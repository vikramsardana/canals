import { describe, expect, it } from 'vitest';
import { haversineKm } from '../src/services/distance.js';
import {
  pickClosestFulfillingWarehouse,
  type WarehouseStock,
} from '../src/services/warehouseSelection.js';

const nyc = { id: 'nyc', latitude: 40.7128, longitude: -74.006 };
const chicago = { id: 'chicago', latitude: 41.8781, longitude: -87.6298 };
const la = { id: 'la', latitude: 34.0522, longitude: -118.2437 };

function warehouse(base: typeof nyc, stock: Record<string, number>): WarehouseStock {
  return { ...base, stock: new Map(Object.entries(stock)) };
}

describe('haversineKm', () => {
  it('matches the known NYC–LA great-circle distance within tolerance', () => {
    const distance = haversineKm(nyc, la);
    expect(distance).toBeGreaterThan(3900);
    expect(distance).toBeLessThan(4000);
  });

  it('is zero for identical points', () => {
    expect(haversineKm(nyc, nyc)).toBe(0);
  });
});

describe('pickClosestFulfillingWarehouse', () => {
  const items = [
    { productId: 'widget', quantity: 2 },
    { productId: 'gadget', quantity: 1 },
  ];

  it('picks the closest warehouse among those that can fulfill every item', () => {
    const warehouses = [
      warehouse(nyc, { widget: 100, gadget: 100 }),
      warehouse(chicago, { widget: 100, gadget: 100 }),
    ];
    // Boston is closest to NYC, so NYC should win over Chicago.
    const choice = pickClosestFulfillingWarehouse(warehouses, items, {
      latitude: 42.3601,
      longitude: -71.0589,
    });
    expect(choice?.warehouseId).toBe('nyc');
  });

  it('skips warehouses missing a product even if they are closer', () => {
    const warehouses = [
      warehouse(nyc, { widget: 100 }), // no gadget stock
      warehouse(chicago, { widget: 100, gadget: 100 }),
    ];
    const choice = pickClosestFulfillingWarehouse(warehouses, items, {
      latitude: 42.3601,
      longitude: -71.0589,
    });
    expect(choice?.warehouseId).toBe('chicago');
  });

  it('skips warehouses without enough quantity', () => {
    const warehouses = [warehouse(nyc, { widget: 1, gadget: 100 })];
    const choice = pickClosestFulfillingWarehouse(warehouses, items, nyc);
    expect(choice).toBeNull();
  });

  it('returns null when no warehouse can fulfill all items', () => {
    const warehouses = [warehouse(la, { widget: 100 })];
    const choice = pickClosestFulfillingWarehouse(warehouses, items, nyc);
    expect(choice).toBeNull();
  });
});
