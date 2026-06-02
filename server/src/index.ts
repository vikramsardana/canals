import { createApp } from './app.js';
import { config } from './config.js';
import { prisma } from './db.js';
import { MockGeocoder } from './services/geocoding.js';
import { MockPaymentClient } from './services/payment.js';

const app = createApp({
  db: prisma,
  geocoder: new MockGeocoder(),
  paymentClient: new MockPaymentClient(),
});

const server = app.listen(config.port, () => {
  console.log(`Order service listening on http://localhost:${config.port}`);
});

async function shutdown() {
  server.close();
  await prisma.$disconnect();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
