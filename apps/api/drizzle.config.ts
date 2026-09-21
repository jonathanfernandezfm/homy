import { defineConfig } from 'drizzle-kit';

/**
 * Only used by `pnpm --filter @hofy/api db:generate`. The server never reads
 * this file: it applies the committed SQL in `drizzle/` on boot.
 */
export default defineConfig({
  dialect: 'postgresql',
  schema: './src/platform/db/schema.ts',
  out: './drizzle',
  dbCredentials: {
    url: process.env.DATABASE_URL ?? 'postgres://hofy:hofy@localhost:54329/hofy',
  },
  casing: 'snake_case',
});
