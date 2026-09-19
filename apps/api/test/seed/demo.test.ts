import { asc, eq, inArray, isNull, sql } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { createAuth } from '../../src/auth/auth.js';
import {
  chore,
  choreLog,
  household,
  membership,
  pointsEntry,
  task,
  user,
} from '../../src/platform/db/schema.js';
import type { Database } from '../../src/platform/db/types.js';
import { createBetterAuthSeedUsers } from '../../src/seed/auth-users.js';
import {
  DEMO_EMAILS,
  DEMO_HOUSEHOLD_NAME,
  findDemoHousehold,
  resetDemoData,
} from '../../src/seed/demo-store.js';
import {
  assertLoopbackPublicUrl,
  assertNotProduction,
  assertOnlyDemoUsers,
  MIN_SEED_PASSWORD_LENGTH,
  resolveSeedPassword,
  SeedRefusal,
} from '../../src/seed/guards.js';
import { runDemoSeed, type SeedRuntime } from '../../src/seed/run.js';
import { type SeedReport, seedDemoHousehold } from '../../src/seed/seed-demo.js';
import { callerFor } from '../support/caller.js';
import { makeHousehold, makeMember, makeUser } from '../support/factories.js';
import type { Harness } from '../support/harness.js';
import { useHarness } from '../support/harness.js';

const harness = useHarness();

const ORIGIN = 'http://localhost:3000';
const PASSWORD = 'seed-test-password-2026';
/** The seed walks eight weeks of history one transaction at a time. */
const SEED_TIMEOUT_MS = 300_000;
const NOW = new Date('2026-09-19T10:00:00.000Z');

function authFor(db: Database) {
  return createAuth({
    db,
    secret: 'seed-test-secret-that-is-long-enough',
    baseURL: ORIGIN,
    trustedOrigins: [ORIGIN],
  });
}

async function runSeed(current: Harness, options: { reset?: boolean } = {}): Promise<SeedReport> {
  const auth = authFor(current.db);
  return seedDemoHousehold({
    db: current.db,
    deps: current.deps,
    clock: current.clock,
    users: createBetterAuthSeedUsers(auth),
    password: PASSWORD,
    now: NOW,
    reset: options.reset ?? false,
  });
}

describe('the demo seed', () => {
  it(
    'builds a household whose ledger, schedule and stats all agree',
    async () => {
      const current = harness();
      const report = await runSeed(current);

      expect(report.householdName).toBe(DEMO_HOUSEHOLD_NAME);
      expect(report.people).toHaveLength(3);
      expect(report.inviteCode).toMatch(/^[A-Z2-9]{8}$/);
      expect(report.choreCount).toBeGreaterThanOrEqual(14);
      expect(report.logCount).toBeGreaterThan(60);
      expect(report.passCount).toBeGreaterThanOrEqual(2);
      expect(report.undoneCount).toBeGreaterThanOrEqual(1);
      expect(report.reactionCount).toBeGreaterThan(0);
      expect(report.overdueCount).toBeGreaterThan(0);

      // Exactly one open task per recurring, unarchived chore — the invariant
      // the whole scheduler is built on.
      const openPerChore = await current.db
        .select({
          choreId: task.choreId,
          open: sql<number>`count(*)`.mapWith(Number),
        })
        .from(task)
        .where(eq(task.status, 'open'))
        .groupBy(task.choreId);
      expect(openPerChore.every((entry) => entry.open === 1)).toBe(true);

      const recurring = await current.db
        .select({ id: sql<string>`count(*)`.mapWith(Number) })
        .from(sql`chore`)
        .where(sql`archived_at is null and recurrence is not null`);
      expect(openPerChore).toHaveLength(recurring[0]?.id ?? -1);

      // Balances never go negative, and every balance is exactly what the
      // active logs earned minus what the passes cost.
      const balances = await current.db
        .select({
          memberId: pointsEntry.memberId,
          balance: sql<number>`coalesce(sum(${pointsEntry.delta}), 0)`.mapWith(Number),
        })
        .from(pointsEntry)
        .groupBy(pointsEntry.memberId);
      expect(balances).toHaveLength(3);
      expect(balances.every((entry) => entry.balance >= 0)).toBe(true);

      const earned = await current.db
        .select({
          memberId: choreLog.memberId,
          points: sql<number>`coalesce(sum(${choreLog.points} + ${choreLog.passBonus}), 0)`.mapWith(
            Number,
          ),
        })
        .from(choreLog)
        .where(isNull(choreLog.undoneAt))
        .groupBy(choreLog.memberId);
      const spent = await current.db
        .select({
          memberId: pointsEntry.memberId,
          points: sql<number>`coalesce(sum(-${pointsEntry.delta}), 0)`.mapWith(Number),
        })
        .from(pointsEntry)
        .where(eq(pointsEntry.reason, 'pass_spent'))
        .groupBy(pointsEntry.memberId);

      const earnedBy = new Map(earned.map((entry) => [entry.memberId, entry.points]));
      const spentBy = new Map(spent.map((entry) => [entry.memberId, entry.points]));
      for (const entry of balances) {
        expect({ memberId: entry.memberId, balance: entry.balance }).toEqual({
          memberId: entry.memberId,
          balance: (earnedBy.get(entry.memberId) ?? 0) - (spentBy.get(entry.memberId) ?? 0),
        });
      }
    },
    SEED_TIMEOUT_MS,
  );

  it(
    'leaves three people who can really sign in, with the locales they were given',
    async () => {
      const current = harness();
      const report = await runSeed(current);
      const auth = authFor(current.db);

      for (const person of report.people) {
        const signedIn = await auth.api.signInEmail({
          body: { email: person.email, password: PASSWORD },
        });
        expect(signedIn.user.email).toBe(person.email);
      }

      const locales = await current.db
        .select({ email: user.email, locale: user.locale })
        .from(user)
        .where(inArray(user.email, [...DEMO_EMAILS]))
        .orderBy(user.email);
      expect(locales).toEqual([
        { email: 'ana@homy.test', locale: 'es' },
        { email: 'luis@homy.test', locale: 'en' },
        { email: 'mia@homy.test', locale: 'en' },
      ]);
    },
    SEED_TIMEOUT_MS,
  );

  it(
    'produces a month of stats that is busy, uneven and has a four-in-a-row streak',
    async () => {
      const current = harness();
      const report = await runSeed(current);
      const ana = report.people[0];
      if (ana === undefined) throw new Error('expected the demo people');

      current.clock.set(NOW);
      const summary = await callerFor(current.deps, ana.userId).stats.summary({
        householdId: report.householdId,
        from: report.statsFrom,
        to: report.to,
      });

      expect(summary.period.bucket).toBe('day');
      expect(summary.series).toHaveLength(30);
      expect(summary.members).toHaveLength(3);
      expect(summary.totals.logCount).toBeGreaterThan(30);
      expect(summary.byChore.length).toBeGreaterThanOrEqual(5);

      // Deliberately uneven: one person is clearly carrying the household.
      expect(summary.fairness.balanceScore).not.toBeNull();
      expect(summary.fairness.balanceScore ?? 100).toBeLessThan(85);
      const efforts = summary.members.map((member) => member.effort);
      expect(Math.max(...efforts)).toBeGreaterThan(1.5 * Math.min(...efforts));

      expect(report.streak).not.toBeNull();
      expect(report.streak?.length).toBe(4);
      expect(summary.streaks).toEqual(
        expect.arrayContaining([
          {
            choreId: report.streak?.choreId,
            memberId: report.streak?.memberId,
            length: 4,
          },
        ]),
      );
    },
    SEED_TIMEOUT_MS,
  );

  it(
    'refuses to run a second time unless it is told to reset',
    async () => {
      const current = harness();
      await runSeed(current);

      await expect(runSeed(current)).rejects.toThrow(/already exists/i);

      const again = await runSeed(current, { reset: true });
      expect(again.householdId).not.toBe('');
      const households = await current.db
        .select({ id: household.id })
        .from(household)
        .where(eq(household.name, DEMO_HOUSEHOLD_NAME));
      expect(households).toHaveLength(1);
    },
    SEED_TIMEOUT_MS,
  );

  it(
    'resets only what the demo created',
    async () => {
      const current = harness();
      const report = await runSeed(current);

      const outsider = await makeUser(current.db, { name: 'Real Person' });
      const theirs = await makeHousehold(current.db, { name: 'Casa Real' });
      await makeMember(current.db, {
        householdId: theirs.id,
        userId: outsider.id,
        role: 'owner',
      });

      const removed = await resetDemoData(current.db);

      expect(removed).toEqual({ households: 1, users: 3 });
      expect(await findDemoHousehold(current.db)).toBeNull();
      expect(
        await current.db.select({ id: user.id }).from(user).where(eq(user.id, outsider.id)),
      ).toHaveLength(1);
      expect(
        await current.db
          .select({ id: household.id })
          .from(household)
          .where(eq(household.id, theirs.id)),
      ).toHaveLength(1);
      expect(
        await current.db
          .select({ id: membership.id })
          .from(membership)
          .where(eq(membership.householdId, theirs.id)),
      ).toHaveLength(1);
      expect(
        await current.db
          .select({ id: choreLog.id })
          .from(choreLog)
          .where(eq(choreLog.householdId, report.householdId)),
      ).toHaveLength(0);
    },
    SEED_TIMEOUT_MS,
  );
});

const LEFT_AT = new Date('2026-09-01T10:00:00.000Z');
const DONE_AT = new Date('2026-09-10T10:00:00.000Z');

interface FixturePerson {
  readonly email: string;
  /** Whether their membership row is a departure rather than a live one. */
  readonly left?: boolean;
}

interface FixtureHousehold {
  readonly id: string;
  readonly userIds: Readonly<Record<string, string>>;
  readonly logId: string;
}

let fixtures = 0;

/**
 * A household with people, a chore and one log, built straight out of the
 * factories: a store test costs a handful of inserts rather than eight weeks of
 * seeded history.
 */
async function makeLivedIn(
  db: Database,
  name: string,
  people: readonly FixturePerson[],
): Promise<FixtureHousehold> {
  fixtures += 1;
  const tag = `fx${fixtures}`;
  const created = await makeHousehold(db, {
    id: `${tag}-household`,
    name,
    inviteCode: tag.toUpperCase().padEnd(8, 'X'),
  });

  const userIds: Record<string, string> = {};
  const memberIds: string[] = [];
  for (const [index, person] of people.entries()) {
    const account = await makeUser(db, {
      id: `${tag}-user-${index}`,
      name: person.email,
      email: person.email,
    });
    const member = await makeMember(db, {
      id: `${tag}-member-${index}`,
      householdId: created.id,
      userId: account.id,
      role: index === 0 ? 'owner' : 'member',
      leftAt: person.left === true ? LEFT_AT : null,
    });
    userIds[person.email] = account.id;
    memberIds.push(member.id);
  }

  const owner = memberIds[0];
  if (owner === undefined) throw new Error('a household fixture needs at least one member');
  await db.insert(chore).values({
    id: `${tag}-chore`,
    householdId: created.id,
    name: 'Wash the dishes',
    iconKey: 'dishes',
    area: 'kitchen',
    points: 10,
    qrToken: `${tag}-qr-token`,
    assignment: { mode: 'anyone' },
  });
  await db.insert(choreLog).values({
    id: `${tag}-log`,
    householdId: created.id,
    choreId: `${tag}-chore`,
    memberId: owner,
    doneAt: DONE_AT,
    source: 'app',
    points: 10,
  });

  return { id: created.id, userIds, logId: `${tag}-log` };
}

const DEMO_PEOPLE_FIXTURE: readonly FixturePerson[] = DEMO_EMAILS.map((email) => ({ email }));

async function householdIds(db: Database): Promise<string[]> {
  const rows = await db.select({ id: household.id }).from(household).orderBy(asc(household.id));
  return rows.map((row) => row.id);
}

async function logIds(db: Database): Promise<string[]> {
  const rows = await db.select({ id: choreLog.id }).from(choreLog).orderBy(asc(choreLog.id));
  return rows.map((row) => row.id);
}

async function emails(db: Database): Promise<string[]> {
  const rows = await db.select({ email: user.email }).from(user).orderBy(asc(user.email));
  return rows.map((row) => row.email);
}

async function memberCount(db: Database, householdId: string): Promise<number> {
  const rows = await db
    .select({ id: membership.id })
    .from(membership)
    .where(eq(membership.householdId, householdId));
  return rows.length;
}

describe('the demo store — what counts as demo data', () => {
  it('leaves a real household that happens to be called Casa Demo alone', async () => {
    const current = harness();
    const demo = await makeLivedIn(current.db, DEMO_HOUSEHOLD_NAME, DEMO_PEOPLE_FIXTURE);
    const real = await makeLivedIn(current.db, DEMO_HOUSEHOLD_NAME, [
      { email: 'real.owner@example.com' },
    ]);

    expect((await findDemoHousehold(current.db))?.id).toBe(demo.id);
    expect(await resetDemoData(current.db)).toEqual({ households: 1, users: 3 });
    expect(await householdIds(current.db)).toEqual([real.id]);
    expect(await logIds(current.db)).toEqual([real.logId]);
    expect(await emails(current.db)).toEqual(['real.owner@example.com']);
  });

  it('leaves a real Casa Demo alone even after a demo account passed through it', async () => {
    const current = harness();
    const demo = await makeLivedIn(current.db, DEMO_HOUSEHOLD_NAME, DEMO_PEOPLE_FIXTURE);
    const real = await makeLivedIn(current.db, DEMO_HOUSEHOLD_NAME, [
      { email: 'real.owner@example.com' },
    ]);
    // Mia joined the real household and left again. The membership row stays
    // behind, and it is the only thing tying a demo account to real data.
    await makeMember(current.db, {
      id: 'visiting-mia',
      householdId: real.id,
      userId: demo.userIds['mia@homy.test'] ?? '',
      leftAt: LEFT_AT,
    });

    await expect(resetDemoData(current.db)).rejects.toThrow(/still a member/i);

    expect(await householdIds(current.db)).toEqual([demo.id, real.id].sort());
    expect(await logIds(current.db)).toEqual([demo.logId, real.logId].sort());
    expect(await memberCount(current.db, real.id)).toBe(2);
    expect(await emails(current.db)).toHaveLength(4);
  });

  it('never treats a differently named household as the demo, whoever lives in it', async () => {
    const current = harness();
    const theirs = await makeLivedIn(current.db, 'Piso de Ana', DEMO_PEOPLE_FIXTURE);

    expect(await findDemoHousehold(current.db)).toBeNull();
    await expect(resetDemoData(current.db)).rejects.toThrow(/still a member/i);

    expect(await householdIds(current.db)).toEqual([theirs.id]);
    expect(await logIds(current.db)).toEqual([theirs.logId]);
    expect(await memberCount(current.db, theirs.id)).toBe(3);
    expect(await emails(current.db)).toEqual([...DEMO_EMAILS].sort());
  });

  it('refuses before it deletes anything when a demo account lives somewhere else', async () => {
    const current = harness();
    const demo = await makeLivedIn(current.db, DEMO_HOUSEHOLD_NAME, DEMO_PEOPLE_FIXTURE);
    const neighbour = await makeLivedIn(current.db, 'Casa Vecina', [
      { email: 'real.owner@example.com' },
    ]);
    await makeMember(current.db, {
      id: 'visiting-mia',
      householdId: neighbour.id,
      userId: demo.userIds['mia@homy.test'] ?? '',
    });

    await expect(resetDemoData(current.db)).rejects.toThrow(/still a member/i);

    // Nothing at all: the delete must not commit ahead of the refusal.
    expect(await householdIds(current.db)).toEqual([demo.id, neighbour.id].sort());
    expect(await logIds(current.db)).toEqual([demo.logId, neighbour.logId].sort());
    expect(await memberCount(current.db, demo.id)).toBe(3);
    expect(await emails(current.db)).toHaveLength(4);
  });
});

const LOCAL_ENV: Readonly<Record<string, string>> = {
  DATABASE_URL: 'postgres://homy:homy@localhost:5432/homy',
  BETTER_AUTH_SECRET: 'seed-test-secret-that-is-long-enough',
  PUBLIC_URL: ORIGIN,
  SEED_PASSWORD: PASSWORD,
};

interface RecordedRun {
  readonly runtime: SeedRuntime;
  /** Whether the guards let the run get as far as the database at all. */
  opened(): boolean;
}

function runtimeFor(
  current: Harness,
  env: Record<string, string | undefined>,
  argv: readonly string[] = [],
): RecordedRun {
  let opened = false;
  return {
    opened: () => opened,
    runtime: {
      env,
      argv,
      now: NOW,
      open: async () => {
        opened = true;
        return {
          db: current.db,
          deps: current.deps,
          clock: current.clock,
          users: createBetterAuthSeedUsers(authFor(current.db)),
          close: async () => {},
        };
      },
    },
  };
}

async function countRows(current: Harness): Promise<{ users: number; households: number }> {
  return {
    users: (await current.db.select({ id: user.id }).from(user)).length,
    households: (await current.db.select({ id: household.id }).from(household)).length,
  };
}

describe('the demo seed refuses to run where it should not', () => {
  it('stops at NODE_ENV=production without opening the database', async () => {
    const current = harness();
    const run = runtimeFor(current, { ...LOCAL_ENV, NODE_ENV: 'production' });

    await expect(runDemoSeed(run.runtime)).rejects.toThrow(SeedRefusal);
    expect(run.opened()).toBe(false);
    expect(await countRows(current)).toEqual({ users: 0, households: 0 });
  });

  it('stops at a PUBLIC_URL that is not this machine, NODE_ENV unset or not', async () => {
    const current = harness();
    // Exactly the shape a deployment has: nothing sets NODE_ENV, so the config
    // calls it "development" and the only real signal is where the API answers.
    const run = runtimeFor(current, { ...LOCAL_ENV, PUBLIC_URL: 'https://homy.example.com' });

    await expect(runDemoSeed(run.runtime)).rejects.toThrow(/loopback/i);
    expect(run.opened()).toBe(false);
    expect(await countRows(current)).toEqual({ users: 0, households: 0 });
  });

  it('knows which hosts are this machine', () => {
    for (const url of ['http://localhost:3000', 'http://127.0.0.1:3000', 'http://[::1]:3000']) {
      expect(() => assertLoopbackPublicUrl(url)).not.toThrow();
    }
    for (const url of [
      'https://homy.example.com',
      'http://192.168.1.10:3000',
      'http://homy.local',
      'not a url at all',
    ]) {
      expect(() => assertLoopbackPublicUrl(url)).toThrow(SeedRefusal);
    }
  });

  it('keeps NODE_ENV=production a refusal on its own', () => {
    expect(() => assertNotProduction({ NODE_ENV: 'production' })).toThrow(SeedRefusal);
    expect(() => assertNotProduction({ NODE_ENV: 'development' })).not.toThrow();
    expect(() => assertNotProduction({})).not.toThrow();
  });

  it('has no password of its own: it is either given one or it makes one', () => {
    const made = resolveSeedPassword({});
    expect(made.generated).toBe(true);
    expect(made.value.length).toBeGreaterThanOrEqual(16);
    // Cryptographically random, so no two runs share a password.
    expect(resolveSeedPassword({}).value).not.toBe(made.value);

    expect(() => resolveSeedPassword({ SEED_PASSWORD: 'short' })).toThrow(SeedRefusal);
    expect(() =>
      resolveSeedPassword({ SEED_PASSWORD: 'x'.repeat(MIN_SEED_PASSWORD_LENGTH - 1) }),
    ).toThrow(SeedRefusal);
    expect(resolveSeedPassword({ SEED_PASSWORD: PASSWORD })).toEqual({
      value: PASSWORD,
      generated: false,
    });
  });

  it('stops at a database that already has accounts of its own, and writes nothing', async () => {
    const current = harness();
    await makeUser(current.db, { name: 'Real Person', email: 'boot@homy.test' });
    const run = runtimeFor(current, LOCAL_ENV);

    await expect(runDemoSeed(run.runtime)).rejects.toThrow(/--allow-existing-users/);
    expect(await countRows(current)).toEqual({ users: 1, households: 0 });
  });

  it('goes ahead over existing accounts only when it is told to', async () => {
    const current = harness();
    await makeUser(current.db, { name: 'Real Person', email: 'boot@homy.test' });

    await expect(assertOnlyDemoUsers(current.db, false)).rejects.toThrow(SeedRefusal);
    await expect(assertOnlyDemoUsers(current.db, true)).resolves.toBeUndefined();
  });

  it('counts its own three accounts as no obstacle at all', async () => {
    const current = harness();
    for (const email of DEMO_EMAILS) await makeUser(current.db, { name: email, email });

    await expect(assertOnlyDemoUsers(current.db, false)).resolves.toBeUndefined();
  });
});
