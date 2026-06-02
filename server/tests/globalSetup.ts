import { execSync } from 'node:child_process';

const testDatabaseUrl =
  process.env.TEST_DATABASE_URL ??
  'postgresql://canals:canals@localhost:5432/canals_test?schema=public';

export default function setup() {
  // Create the test database (if needed) and sync the Prisma schema to it.
  execSync('prisma db push --skip-generate --accept-data-loss', {
    stdio: 'inherit',
    env: { ...process.env, DATABASE_URL: testDatabaseUrl },
  });
}
