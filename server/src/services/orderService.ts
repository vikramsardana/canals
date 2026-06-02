import { Prisma } from '@prisma/client';
import type { Db } from '../db.js';
import {
  CustomerNotFoundError,
  NoFulfillableWarehouseError,
  PaymentDeclinedError,
  ProductNotFoundError,
} from '../errors.js';
import type { CreateOrderInput } from '../schemas.js';
import type { Geocoder } from './geocoding.js';
import { PaymentDeclined, type PaymentClient } from './payment.js';
import { selectWarehouse, type RequestedItem } from './warehouseSelection.js';

export interface OrderServiceDeps {
  db: Db;
  geocoder: Geocoder;
  paymentClient: PaymentClient;
}

const orderInclude = {
  items: { include: { product: true } },
  warehouse: true,
  customer: true,
} satisfies Prisma.OrderInclude;

export type CreatedOrder = Prisma.OrderGetPayload<{ include: typeof orderInclude }>;

function mergeItems(items: CreateOrderInput['items']): RequestedItem[] {
  const quantities = new Map<string, number>();
  for (const item of items) {
    quantities.set(item.productId, (quantities.get(item.productId) ?? 0) + item.quantity);
  }
  return [...quantities].map(([productId, quantity]) => ({ productId, quantity }));
}

export class OrderService {
  constructor(private readonly deps: OrderServiceDeps) {}

  async createOrder(input: CreateOrderInput): Promise<CreatedOrder> {
    const { db, geocoder, paymentClient } = this.deps;
    const items = mergeItems(input.items);

    const customer = await db.customer.findUnique({ where: { id: input.customerId } });
    if (!customer) throw new CustomerNotFoundError(input.customerId);

    const products = await db.product.findMany({
      where: { id: { in: items.map((item) => item.productId) } },
    });
    const priceById = new Map(products.map((product) => [product.id, product.priceCents]));
    const missing = items.filter((item) => !priceById.has(item.productId));
    if (missing.length > 0) {
      throw new ProductNotFoundError(missing.map((item) => item.productId));
    }

    const totalCents = items.reduce(
      (sum, item) => sum + priceById.get(item.productId)! * item.quantity,
      0,
    );

    const destination = await geocoder.geocode(input.shippingAddress);

    const choice = await selectWarehouse(db, items, destination);
    if (!choice) throw new NoFulfillableWarehouseError();
    const { warehouseId } = choice;

    // Reserve inventory atomically: lock the rows, re-check under the lock, then decrement and
    // record the order. Payment happens after this commits so a slow external call never holds
    // database row locks.
    const orderId = await db.$transaction(async (tx) => {
      const productIds = items.map((item) => item.productId);
      const locked = await tx.$queryRaw<Array<{ productId: string; quantity: number }>>(
        Prisma.sql`SELECT "productId", quantity FROM inventory
                   WHERE "warehouseId" = ${warehouseId}
                     AND "productId" IN (${Prisma.join(productIds)})
                   FOR UPDATE`,
      );
      const lockedQuantities = new Map(locked.map((row) => [row.productId, row.quantity]));

      const stillAvailable = items.every(
        (item) => (lockedQuantities.get(item.productId) ?? 0) >= item.quantity,
      );
      if (!stillAvailable) throw new NoFulfillableWarehouseError();

      for (const item of items) {
        await tx.inventory.update({
          where: { warehouseId_productId: { warehouseId, productId: item.productId } },
          data: { quantity: { decrement: item.quantity } },
        });
      }

      const order = await tx.order.create({
        data: {
          customerId: input.customerId,
          warehouseId,
          status: 'PENDING',
          totalCents,
          addressLine1: input.shippingAddress.line1,
          city: input.shippingAddress.city,
          postalCode: input.shippingAddress.postalCode,
          country: input.shippingAddress.country,
          latitude: destination.latitude,
          longitude: destination.longitude,
          items: {
            create: items.map((item) => ({
              productId: item.productId,
              quantity: item.quantity,
              unitPriceCents: priceById.get(item.productId)!,
            })),
          },
        },
      });
      return order.id;
    });

    try {
      const { paymentId } = await paymentClient.charge({
        creditCardNumber: input.creditCardNumber,
        amountCents: totalCents,
        description: `Order ${orderId}`,
      });
      return db.order.update({
        where: { id: orderId },
        data: { status: 'PAID', paymentId },
        include: orderInclude,
      });
    } catch (error) {
      if (error instanceof PaymentDeclined) {
        await this.compensate(orderId, items, warehouseId);
        throw new PaymentDeclinedError(error.message);
      }
      throw error;
    }
  }

  // Payment failed after stock was reserved: restore the inventory and mark the order failed.
  private async compensate(
    orderId: string,
    items: RequestedItem[],
    warehouseId: string,
  ): Promise<void> {
    await this.deps.db.$transaction(async (tx) => {
      for (const item of items) {
        await tx.inventory.update({
          where: { warehouseId_productId: { warehouseId, productId: item.productId } },
          data: { quantity: { increment: item.quantity } },
        });
      }
      await tx.order.update({ where: { id: orderId }, data: { status: 'PAYMENT_FAILED' } });
    });
  }
}
