import express, { type ErrorRequestHandler, type Express } from 'express';
import type { Db } from './db.js';
import { DomainError } from './errors.js';
import { createCatalogRouter } from './routes/catalog.js';
import { createOrdersRouter } from './routes/orders.js';
import type { Geocoder } from './services/geocoding.js';
import { OrderService } from './services/orderService.js';
import type { PaymentClient } from './services/payment.js';

export interface AppDeps {
  db: Db;
  geocoder: Geocoder;
  paymentClient: PaymentClient;
}

const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  if (error instanceof DomainError) {
    res.status(error.status).json({ error: { code: error.code, message: error.message } });
    return;
  }
  console.error(error);
  res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Something went wrong' } });
};

export function createApp(deps: AppDeps): Express {
  const orderService = new OrderService(deps);

  const app = express();
  app.use(express.json());

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.use(createCatalogRouter(deps.db));
  app.use(createOrdersRouter(orderService));

  app.use(errorHandler);

  return app;
}
