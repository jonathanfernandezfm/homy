import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import type { Pool } from 'pg';
import { describe, expect, it } from 'vitest';
import { applyMigrations } from '../../src/platform/db/migrate.js';

interface Released {
  readonly destroyed: unknown;
}

interface FakePool {
  readonly pool: Pool;
  readonly statements: string[];
  readonly released: Released[];
}

/**
 * A pool whose single client answers the advisory-lock statements however the
 * test needs it to, so the failure paths around the lock can be exercised
 * without a server that is willing to break on command.
 */
function fakePool(onQuery: (statement: string) => void): FakePool {
  const statements: string[] = [];
  const released: Released[] = [];
  const client = {
    query: (statement: string) => {
      statements.push(statement);
      onQuery(statement);
      return Promise.resolve({ rows: [] });
    },
    release: (destroyed?: unknown) => {
      released.push({ destroyed });
    },
  };

  return {
    pool: { connect: () => Promise.resolve(client) } as unknown as Pool,
    statements,
    released,
  };
}

/** A database whose migration step fails the way an unreachable server would. */
function failingDatabase(message: string): NodePgDatabase {
  return {
    dialect: {
      migrate: () => Promise.reject(new Error(message)),
    },
    session: {},
  } as unknown as NodePgDatabase;
}

/** A database whose migration step does nothing at all, and succeeds. */
function idleDatabase(): NodePgDatabase {
  return {
    dialect: { migrate: () => Promise.resolve() },
    session: {},
  } as unknown as NodePgDatabase;
}

describe('applyMigrations when the advisory lock misbehaves', () => {
  it('reports the migration failure, not the unlock that failed after it', async () => {
    const { pool, released } = fakePool((statement) => {
      if (statement.includes('unlock')) throw new Error('connection terminated unexpectedly');
    });

    await expect(applyMigrations(failingDatabase('relation already exists'), pool)).rejects.toThrow(
      'relation already exists',
    );
    // The connection may still be holding the lock, so it is destroyed rather
    // than handed back to the pool: ending the session is what releases it.
    expect(released).toEqual([{ destroyed: true }]);
  });

  it('still hands the connection back when everything worked', async () => {
    const { pool, released, statements } = fakePool(() => {});

    await expect(applyMigrations(idleDatabase(), pool)).resolves.toBeUndefined();

    expect(statements).toEqual(['select pg_advisory_lock($1)', 'select pg_advisory_unlock($1)']);
    expect(released).toEqual([{ destroyed: false }]);
  });

  it('surfaces an unlock failure when the migration itself succeeded', async () => {
    const { pool, released } = fakePool((statement) => {
      if (statement.includes('unlock')) throw new Error('connection terminated unexpectedly');
    });

    await expect(applyMigrations(idleDatabase(), pool)).rejects.toThrow(
      'connection terminated unexpectedly',
    );
    expect(released).toEqual([{ destroyed: true }]);
  });

  it('releases the connection when the lock itself could not be taken', async () => {
    const { pool, released } = fakePool((statement) => {
      throw new Error(`no connection for ${statement}`);
    });

    await expect(applyMigrations(idleDatabase(), pool)).rejects.toThrow('pg_advisory_lock');
    expect(released).toEqual([{ destroyed: true }]);
  });
});
