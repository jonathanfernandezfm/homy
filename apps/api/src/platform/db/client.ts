import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { applyMigrations } from './migrate.js';
import type { Database } from './types.js';

export interface DatabaseConnection {
  readonly db: Database;
  /** Applies the committed SQL migrations; called once on boot. */
  migrate(): Promise<void>;
  close(): Promise<void>;
}

/** The production connection: one node-postgres pool for the whole process. */
export function connectDatabase(databaseUrl: string): DatabaseConnection {
  const pool = new Pool({ connectionString: databaseUrl });
  // No `schema` option: repositories use the SQL builders, not the relational
  // query API, which keeps `Database` driver-agnostic (see `./types.ts`).
  const db = drizzle(pool);

  return {
    db,
    migrate: () => applyMigrations(db, pool),
    close: () => pool.end(),
  };
}
