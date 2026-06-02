import { Router } from 'express';
import type { OrderService, CreatedOrder } from '../services/orderService.js';
import { createOrderSchema } from '../schemas.js';

function serializeOrder(order: CreatedOrder) {
  return {
    id: order.id,
    status: order.status,
    totalCents: order.totalCents,
    paymentId: order.paymentId,
    createdAt: order.createdAt,
    customer: { id: order.customer.id, name: order.customer.name },
    warehouse: { id: order.warehouse.id, name: order.warehouse.name },
    shippingAddress: {
      line1: order.addressLine1,
      city: order.city,
      postalCode: order.postalCode,
      country: order.country,
      latitude: order.latitude,
      longitude: order.longitude,
    },
    items: order.items.map((item) => ({
      productId: item.productId,
      name: item.product.name,
      quantity: item.quantity,
      unitPriceCents: item.unitPriceCents,
    })),
  };
}

export function createOrdersRouter(orderService: OrderService): Router {
  const router = Router();

  router.post('/orders', async (req, res, next) => {
    const parsed = createOrderSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: {
          code: 'INVALID_REQUEST',
          message: 'Request body is invalid',
          details: parsed.error.flatten(),
        },
      });
      return;
    }

    try {
      const order = await orderService.createOrder(parsed.data);
      res.status(201).json(serializeOrder(order));
    } catch (error) {
      next(error);
    }
  });

  return router;
}
