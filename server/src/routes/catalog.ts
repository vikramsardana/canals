import { Router } from 'express';
import type { Db } from '../db.js';

/**
 * Read-only convenience endpoint so the UI can populate its order form. Managing these
 * entities is out of scope; they are seeded.
 */
export function createCatalogRouter(db: Db): Router {
  const router = Router();

  router.get('/catalog', async (_req, res, next) => {
    try {
      const [customers, products, warehouses] = await Promise.all([
        db.customer.findMany({ select: { id: true, name: true, email: true } }),
        db.product.findMany({ select: { id: true, sku: true, name: true, priceCents: true } }),
        db.warehouse.findMany({ select: { id: true, name: true } }),
      ]);
      res.json({ customers, products, warehouses });
    } catch (error) {
      next(error);
    }
  });

  return router;
}
