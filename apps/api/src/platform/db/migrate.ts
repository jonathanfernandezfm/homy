import { fileURLToPath } from 'node:url';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';

/** The committed SQL in `apps/api/drizzle`, resolved relative to this module. */
export const MIGRATIONS_FOLDER = fileURLToPath(new URL('../../../drizzle', import.meta.url));

/**
 * Applied on boot so `docker compose up` is the only step a self-hoster needs.
 * Drizzle's migrator takes its own lock, so concurrent boots are safe.
 */
export async function applyMigrations<TSchema extends Record<string, unknown>>(
  db: NodePgDatabase<TSchema>,
): Promise<void> {
  await migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });
}
