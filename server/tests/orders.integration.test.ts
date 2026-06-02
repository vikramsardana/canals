import { PrismaClient } from '@prisma/client';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { seedDatabase } from '../prisma/seedData.js';
import { createApp } from '../src/app.js';
import { MockGeocoder } from '../src/services/geocoding.js';
import { MockPaymentClient } from '../src/services/payment.js';

const prisma = new PrismaClient();
const app = createApp({
  db: prisma,
  geocoder: new MockGeocoder(),
  paymentClient: new MockPaymentClient(),
});

const newYorkAddress = {
  line1: '350 Fifth Avenue',
  city: 'New York',
  postalCode: '10118',
  country: 'USA',
};

beforeEach(async () => {
  await seedDatabase(prisma);
});

afterAll(async () => {
  await prisma.$disconnect();
});

function inventoryFor(warehouseId: string, productId: string) {
  return prisma.inventory.findUnique({
    where: { warehouseId_productId: { warehouseId, productId } },
  });
}

describe('POST /orders', () => {
  it('creates a PAID order from the closest warehouse and decrements stock', async () => {
    const response = await request(app)
      .post('/orders')
      .send({
        customerId: 'cust_vikram',
        shippingAddress: newYorkAddress,
        items: [
          { productId: 'prod_widget', quantity: 2 },
          { productId: 'prod_gadget', quantity: 1 },
        ],
        creditCardNumber: '4242424242424242',
      });

    expect(response.status).toBe(201);
    expect(response.body.status).toBe('PAID');
    expect(response.body.paymentId).toBeTruthy();
    // New York and Chicago both stock these; New York is closest to the address.
    expect(response.body.warehouse.name).toBe('East Coast (New York)');
    expect(response.body.totalCents).toBe(2 * 1999 + 4950);

    expect((await inventoryFor('wh_nyc', 'prod_widget'))!.quantity).toBe(98);
    expect((await inventoryFor('wh_nyc', 'prod_gadget'))!.quantity).toBe(99);
  });

  it('declines payment, records PAYMENT_FAILED, and restores stock', async () => {
    const response = await request(app)
      .post('/orders')
      .send({
        customerId: 'cust_vikram',
        shippingAddress: newYorkAddress,
        items: [{ productId: 'prod_widget', quantity: 3 }],
        creditCardNumber: MockPaymentClient.DECLINED_CARD,
      });

    expect(response.status).toBe(402);
    expect(response.body.error.code).toBe('PAYMENT_DECLINED');

    // Stock is restored after the compensating transaction.
    expect((await inventoryFor('wh_nyc', 'prod_widget'))!.quantity).toBe(100);

    const failed = await prisma.order.findFirst({ where: { status: 'PAYMENT_FAILED' } });
    expect(failed).not.toBeNull();
  });

  it('returns 409 when no single warehouse can fulfill all items', async () => {
    const response = await request(app)
      .post('/orders')
      .send({
        customerId: 'cust_vikram',
        shippingAddress: newYorkAddress,
        items: [{ productId: 'prod_doohickey', quantity: 1000 }],
        creditCardNumber: '4242424242424242',
      });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('NO_FULFILLABLE_WAREHOUSE');
    expect(await prisma.order.count()).toBe(0);
  });

  it('rejects an invalid request body with 400', async () => {
    const response = await request(app).post('/orders').send({ customerId: '' });
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('INVALID_REQUEST');
  });

  it('returns 404 for an unknown product', async () => {
    const response = await request(app)
      .post('/orders')
      .send({
        customerId: 'cust_vikram',
        shippingAddress: newYorkAddress,
        items: [{ productId: 'does-not-exist', quantity: 1 }],
        creditCardNumber: '4242424242424242',
      });

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('PRODUCT_NOT_FOUND');
  });
});
