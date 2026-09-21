import { defineConfig } from 'drizzle-kit';

/**
 * Only used by `pnpm --filter @homy/api db:generate`. The server never reads
 * this file: it applies the committed SQL in `drizzle/` on boot.
 */
export default defineConfig({
  dialect: 'postgresql',
  schema: './src/platform/db/schema.ts',
  out: './drizzle',
  dbCredentials: {
    url: process.env.DATABASE_URL ?? 'postgres://homy:homy@localhost:54329/homy',
  },
  casing: 'snake_case',
});
