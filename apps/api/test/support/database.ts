import { PGlite } from '@electric-sql/pglite';
import { sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { MIGRATIONS_FOLDER } from '../../src/platform/db/migrate.js';
import type { Database } from '../../src/platform/db/types.js';

export interface TestDatabase {
  readonly db: Database;
  /** Empties every table while keeping the migrated structure. */
  reset(): Promise<void>;
  close(): Promise<void>;
}

/** Every table a test writes to, children first so `truncate` needs no ordering luck. */
export const TEST_TABLES = [
  'reaction',
  'points_entry',
  'chore_log',
  'task',
  'chore',
  'membership',
  'push_token',
  'web_push_subscription',
  'household',
  'session',
  'account',
  'verification',
  'user',
];

/** Empties every table while keeping the migrated structure, on any driver. */
export function truncateAll(): string {
  return `truncate table ${TEST_TABLES.map((table) => `"${table}"`).join(', ')} cascade`;
}

/**
 * An in-process Postgres with the real committed migrations applied, so the
 * repositories under test run against the same DDL production gets.
 */
export async function createTestDatabase(): Promise<TestDatabase> {
  const client = new PGlite();
  const db = drizzle(client);
  await migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });

  return {
    db,
    reset: async () => {
      await db.execute(sql.raw(truncateAll()));
    },
    close: () => client.close(),
  };
}
