import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';

/**
 * The one database type repositories are written against. It is deliberately
 * driver-agnostic: production runs node-postgres and tests run PGlite, and both
 * satisfy this shape — so repositories are exercised for real in both places.
 *
 * A transaction handle is also a `PgDatabase`, so use-cases can hand either a
 * pool or a transaction to a repository.
 */
export type Database = PgDatabase<PgQueryResultHKT>;
