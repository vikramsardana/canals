import { defineConfig } from 'vitest/config';

const testDatabaseUrl =
  process.env.TEST_DATABASE_URL ??
  'postgresql://canals:canals@localhost:5432/canals_test?schema=public';

export default defineConfig({
  test: {
    environment: 'node',
    env: {
      DATABASE_URL: testDatabaseUrl,
    },
    globalSetup: ['./tests/globalSetup.ts'],
    fileParallelism: false,
    hookTimeout: 60_000,
  },
});
