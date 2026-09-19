import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { applyMigrations } from './migrate.js';
import type { Database } from './types.js';

export interface DatabaseConnection {
  readonly db: Database;
  /**
   * The pool behind `db`. Anything that needs a connection of its very own —
   * a session-level advisory lock, which belongs to the session that took it —
   * checks one out here rather than going through the query builder.
   */
  readonly pool: Pool;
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
    pool,
    migrate: () => applyMigrations(db, pool),
    close: () => pool.end(),
  };
}
