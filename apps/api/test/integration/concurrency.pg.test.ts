import { randomUUID } from 'node:crypto';
import type { ChoreInput } from '@homy/domain';
import { sql } from 'drizzle-orm';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Pool } from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createFakeClock, type FakeClock } from '../../src/platform/clock.js';
import { MIGRATIONS_FOLDER } from '../../src/platform/db/migrate.js';
import { type AppDeps, createDeps } from '../../src/platform/deps.js';
import { createFakeIds } from '../../src/platform/ids.js';
import { createFakeTokens } from '../../src/platform/tokens.js';
import { seedHousehold } from '../households/fixtures.js';
import { callerFor } from '../support/caller.js';
import { truncateAll } from '../support/database.js';
import { createRecordingEvents } from '../support/events.js';
import { type Harness, TEST_NOW } from '../support/harness.js';

const DATABASE_URL = process.env.TEST_DATABASE_URL;

/** Enough pooled clients for every writer in a race to hold one at the same time. */
const POOL_SIZE = 8;
const SETUP_TIMEOUT_MS = 60_000;

const DISHES = {
  name: 'Wash the dishes',
  iconKey: 'dishes',
  area: 'kitchen',
  points: 10,
  recurrence: { kind: 'interval', everyDays: 1 },
  assignment: { mode: 'anyone' },
  reminderTime: null,
} satisfies ChoreInput;

/** A one-off chore worth exactly one pass, used to fund a passer to the penny. */
const ERRAND = {
  ...DISHES,
  name: 'Big shop',
  points: 20,
  recurrence: null,
} satisfies ChoreInput;

/**
 * The locking these use-cases rely on can only be observed where transactions
 * genuinely overlap. PGlite runs them one after another, so a `Promise.all` there
 * proves nothing about locks: these proofs need a real server and are skipped
 * unless `TEST_DATABASE_URL` names one (`pnpm --filter @homy/api test:pg`).
 */
describe.skipIf(DATABASE_URL === undefined)('concurrent writers on real Postgres', () => {
  const adminUrl = DATABASE_URL ?? '';
  const databaseName = `homy_test_${randomUUID().replaceAll('-', '')}`;
  let pool: Pool;
  // The migrator is driver-specific, so this is the node-postgres database
  // rather than the driver-agnostic `Database` the repositories are written to.
  let db: NodePgDatabase;
  let deps: AppDeps;
  let clock: FakeClock;
  let harness: Harness;

  async function onAdmin(statement: string): Promise<void> {
    const admin = new Pool({ connectionString: adminUrl, max: 1 });
    try {
      await admin.query(statement);
    } finally {
      await admin.end();
    }
  }

  function urlFor(name: string): string {
    const parsed = new URL(adminUrl);
    parsed.pathname = `/${name}`;
    return parsed.toString();
  }

  beforeAll(async () => {
    // Its own database, so the developer's data is never touched and the real
    // committed migrations can be applied unchanged.
    await onAdmin(`create database "${databaseName}"`);
    pool = new Pool({ connectionString: urlFor(databaseName), max: POOL_SIZE });
    db = drizzle(pool);
    await migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });
  }, SETUP_TIMEOUT_MS);

  afterAll(async () => {
    await pool.end();
    await onAdmin(`drop database if exists "${databaseName}"`);
  }, SETUP_TIMEOUT_MS);

  beforeEach(async () => {
    await db.execute(sql.raw(truncateAll()));
    clock = createFakeClock(TEST_NOW);
    deps = createDeps({
      db,
      clock,
      ids: createFakeIds('id'),
      tokens: createFakeTokens(),
      events: createRecordingEvents(),
    });
    harness = { db, deps, clock, events: createRecordingEvents(), setInviteCodes: () => {} };
    // A cold pool opens its second connection only once a second writer asks for
    // one, which hands the first writer a head start and hides the very overlap
    // these tests exist to create.
    await Promise.all(Array.from({ length: POOL_SIZE }, () => pool.query('select 1')));
  });

  it('compensates a log once when two undos of it run at the same time', async () => {
    const { household, owner } = await seedHousehold(harness);
    const caller = callerFor(deps, owner.user.id);
    const chore = await caller.chores.create({ householdId: household.id, ...DISHES });
    const logged = await caller.tracking.log({ choreId: chore.chore.id, source: 'app' });

    const outcomes = await Promise.allSettled([
      caller.tracking.undo({ logId: logged.log.id }),
      caller.tracking.undo({ logId: logged.log.id }),
    ]);

    expect(outcomes.filter((outcome) => outcome.status === 'fulfilled')).toHaveLength(1);
    const ledger = await caller.points.ledger({ householdId: household.id });
    expect(ledger.entries.filter((entry) => entry.reason === 'undo')).toHaveLength(1);
    expect(await deps.repos.points.balanceOf(owner.member.id)).toBe(0);
  });

  it('lets a member pay for only one of two passes started at the same time', async () => {
    const { household, owner, members } = await seedHousehold(harness, { extraMembers: 1 });
    const other = members[0];
    if (other === undefined) throw new Error('expected another member');
    const caller = callerFor(deps, owner.user.id);
    const rotation = [owner.member.id, other.member.id];
    // Exactly one pass worth of points, and two tasks asking for one each.
    const errand = await caller.chores.create({ householdId: household.id, ...ERRAND });
    await caller.tracking.log({ choreId: errand.chore.id, source: 'app' });
    const first = await caller.chores.create({
      householdId: household.id,
      ...DISHES,
      name: 'Sweep',
      assignment: { mode: 'rotate', memberIds: rotation, period: 'occurrence' },
    });
    const second = await caller.chores.create({
      householdId: household.id,
      ...DISHES,
      name: 'Mop',
      assignment: { mode: 'rotate', memberIds: rotation, period: 'occurrence' },
    });
    expect(await deps.repos.points.balanceOf(owner.member.id)).toBe(20);

    const outcomes = await Promise.allSettled([
      caller.tasks.pass({ taskId: first.openTask?.id ?? '' }),
      caller.tasks.pass({ taskId: second.openTask?.id ?? '' }),
    ]);

    expect(outcomes.filter((outcome) => outcome.status === 'fulfilled')).toHaveLength(1);
    const ledger = await caller.points.ledger({ householdId: household.id });
    expect(ledger.entries.filter((entry) => entry.reason === 'pass_spent')).toHaveLength(1);
    expect(await deps.repos.points.balanceOf(owner.member.id)).toBe(0);
  });

  it('writes one log when the same member taps the same chore twice at once', async () => {
    const { household, owner } = await seedHousehold(harness);
    const caller = callerFor(deps, owner.user.id);
    const chore = await caller.chores.create({
      householdId: household.id,
      ...DISHES,
      recurrence: null,
    });

    const outcomes = await Promise.allSettled([
      caller.tracking.log({ choreId: chore.chore.id, source: 'app' }),
      caller.tracking.log({ choreId: chore.chore.id, source: 'qr' }),
    ]);

    expect(outcomes.filter((outcome) => outcome.status === 'rejected')).toEqual([]);
    expect(await deps.repos.logs.listRecentByChore(chore.chore.id, 10)).toHaveLength(1);
    expect(await deps.repos.points.balanceOf(owner.member.id)).toBe(10);
  });

  it('keeps one open task when two members log a repeating chore at once', async () => {
    const { household, owner, members } = await seedHousehold(harness, { extraMembers: 1 });
    const other = members[0];
    if (other === undefined) throw new Error('expected another member');
    const caller = callerFor(deps, owner.user.id);
    const chore = await caller.chores.create({ householdId: household.id, ...DISHES });

    const outcomes = await Promise.allSettled([
      caller.tracking.log({ choreId: chore.chore.id, source: 'app' }),
      callerFor(deps, other.user.id).tracking.log({ choreId: chore.chore.id, source: 'app' }),
    ]);

    // Two people really did do it; neither may be answered with a 500.
    expect(outcomes.filter((outcome) => outcome.status === 'rejected')).toEqual([]);
    expect(await deps.repos.tasks.findOpenByChore(chore.chore.id)).not.toBeNull();
    expect(await deps.repos.logs.listRecentByChore(chore.chore.id, 10)).toHaveLength(2);
  });
});
