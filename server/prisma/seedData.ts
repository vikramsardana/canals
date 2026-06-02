import type { PrismaClient } from '@prisma/client';

export const customers = [
  { id: 'cust_vikram', name: 'Vikram Sardana', email: 'vikram@example.com' },
  { id: 'cust_bob', name: 'Bob Martinez', email: 'bob@example.com' },
];

export const products = [
  { id: 'prod_widget', sku: 'WIDGET-001', name: 'Widget', priceCents: 1999 },
  { id: 'prod_gadget', sku: 'GADGET-001', name: 'Gadget', priceCents: 4950 },
  { id: 'prod_gizmo', sku: 'GIZMO-001', name: 'Gizmo', priceCents: 900 },
  { id: 'prod_doohickey', sku: 'DOOHICKEY-001', name: 'Doohickey', priceCents: 12000 },
];

export const warehouses = [
  { id: 'wh_nyc', name: 'East Coast (New York)', latitude: 40.7128, longitude: -74.006 },
  { id: 'wh_chicago', name: 'Central (Chicago)', latitude: 41.8781, longitude: -87.6298 },
  { id: 'wh_la', name: 'West Coast (Los Angeles)', latitude: 34.0522, longitude: -118.2437 },
];

// quantity per (warehouse id, product id); omitted pairs default to 0 stock
export const stock: Record<string, Record<string, number>> = {
  wh_nyc: { prod_widget: 100, prod_gadget: 100, prod_gizmo: 100 },
  wh_chicago: { prod_widget: 100, prod_gadget: 100, prod_gizmo: 100, prod_doohickey: 5 },
  wh_la: { prod_widget: 100, prod_gizmo: 100, prod_doohickey: 100 },
};

export async function seedDatabase(prisma: PrismaClient): Promise<void> {
  await prisma.orderItem.deleteMany();
  await prisma.order.deleteMany();
  await prisma.inventory.deleteMany();
  await prisma.product.deleteMany();
  await prisma.warehouse.deleteMany();
  await prisma.customer.deleteMany();

  await prisma.customer.createMany({ data: customers });
  await prisma.product.createMany({ data: products });
  await prisma.warehouse.createMany({ data: warehouses });

  const inventoryRows = Object.entries(stock).flatMap(([warehouseId, perProduct]) =>
    Object.entries(perProduct).map(([productId, quantity]) => ({ warehouseId, productId, quantity })),
  );
  await prisma.inventory.createMany({ data: inventoryRows });
}
