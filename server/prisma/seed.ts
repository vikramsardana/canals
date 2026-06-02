import { PrismaClient } from '@prisma/client';
import { customers, products, seedDatabase, warehouses } from './seedData.js';

const prisma = new PrismaClient();

seedDatabase(prisma)
  .then(() => {
    console.log(
      `Seeded ${customers.length} customers, ${products.length} products, ` +
        `${warehouses.length} warehouses.`,
    );
  })
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
