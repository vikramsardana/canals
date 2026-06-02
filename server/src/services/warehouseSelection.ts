import type { Db } from '../db.js';
import { haversineKm, type Coordinates } from './distance.js';

export interface RequestedItem {
  productId: string;
  quantity: number;
}

export interface WarehouseStock {
  id: string;
  latitude: number;
  longitude: number;
  stock: Map<string, number>;
}

export interface WarehouseChoice {
  warehouseId: string;
  distanceKm: number;
}

export function pickClosestFulfillingWarehouse(
  warehouses: WarehouseStock[],
  items: RequestedItem[],
  destination: Coordinates,
): WarehouseChoice | null {
  const fulfilling = warehouses.filter((warehouse) =>
    items.every((item) => (warehouse.stock.get(item.productId) ?? 0) >= item.quantity),
  );

  if (fulfilling.length === 0) return null;

  return fulfilling
    .map((warehouse) => ({
      warehouseId: warehouse.id,
      distanceKm: haversineKm(destination, warehouse),
    }))
    .sort((a, b) => a.distanceKm - b.distanceKm)[0]!;
}

export async function selectWarehouse(
  db: Db,
  items: RequestedItem[],
  destination: Coordinates,
): Promise<WarehouseChoice | null> {
  const productIds = items.map((item) => item.productId);
  const rows = await db.inventory.findMany({
    where: { productId: { in: productIds } },
    include: { warehouse: true },
  });

  const byWarehouse = new Map<string, WarehouseStock>();
  for (const row of rows) {
    let entry = byWarehouse.get(row.warehouseId);
    if (!entry) {
      entry = {
        id: row.warehouse.id,
        latitude: row.warehouse.latitude,
        longitude: row.warehouse.longitude,
        stock: new Map(),
      };
      byWarehouse.set(row.warehouseId, entry);
    }
    entry.stock.set(row.productId, row.quantity);
  }

  return pickClosestFulfillingWarehouse([...byWarehouse.values()], items, destination);
}
