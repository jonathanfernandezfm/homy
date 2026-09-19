import { fileURLToPath } from 'node:url';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import type { Pool, PoolClient } from 'pg';

/** The committed SQL in `apps/api/drizzle`, resolved relative to this module. */
export const MIGRATIONS_FOLDER = fileURLToPath(new URL('../../../drizzle', import.meta.url));

/**
 * Advisory lock id for "this database is being migrated". Any constant works
 * as long as every instance uses the same one; this is `homy` in hex.
 */
const MIGRATION_LOCK_KEY = 0x686f_6d79;

/**
 * Applied on boot so `docker compose up` is the only step a self-hoster needs.
 *
 * Drizzle's migrator takes no lock of its own: two instances starting against
 * the same empty database both run `0000`, and the loser dies on a duplicate
 * object. A Postgres advisory lock, held on a connection of its own for the
 * whole migration, makes the second instance wait and then find nothing left
 * to do. The lock is tied to that session, so a crashed instance releases it.
 */
export async function applyMigrations<TSchema extends Record<string, unknown>>(
  db: NodePgDatabase<TSchema>,
  pool: Pool,
): Promise<void> {
  const client = await pool.connect();
  let failure: unknown = null;
  try {
    await client.query('select pg_advisory_lock($1)', [MIGRATION_LOCK_KEY]);
    await migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });
  } catch (error) {
    failure = error;
  }

  const unlockFailure = await releaseLock(client);
  // A connection that could not be told to unlock may still be holding the
  // lock, and the lock is tied to its session — so the connection is destroyed
  // rather than handed back, which is what actually ends that session.
  client.release(unlockFailure !== null);

  // Whatever went wrong first is what the operator needs to read: an unlock
  // that fails on the way out of a broken migration must not stand in for it.
  if (failure !== null) throw failure;
  if (unlockFailure !== null) throw unlockFailure;
}

/** Releases the advisory lock, reporting rather than throwing its failure. */
async function releaseLock(client: PoolClient): Promise<unknown> {
  try {
    await client.query('select pg_advisory_unlock($1)', [MIGRATION_LOCK_KEY]);
    return null;
  } catch (error) {
    return error;
  }
}
