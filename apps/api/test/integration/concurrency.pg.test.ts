import { randomUUID } from 'node:crypto';
import type { ChoreInput } from '@homy/domain';
import { sql } from 'drizzle-orm';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Pool } from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { joinHousehold } from '../../src/households/application/join-household.js';
import { leaveHousehold } from '../../src/households/application/leave-household.js';
import { removeMember } from '../../src/households/application/remove-member.js';
import { createNotificationDispatcher } from '../../src/notifications/application/dispatch.js';
import { createFakeClock, type FakeClock } from '../../src/platform/clock.js';
import { applyMigrations, MIGRATIONS_FOLDER } from '../../src/platform/db/migrate.js';
import { type AppDeps, createDeps } from '../../src/platform/deps.js';
import { createEventBus } from '../../src/platform/events.js';
import { createFakeIds } from '../../src/platform/ids.js';
import { SCHEDULER_LOCK_KEY, startSchedulerRunner } from '../../src/platform/scheduler-runner.js';
import { createFakeTokens } from '../../src/platform/tokens.js';
import { passTask } from '../../src/schedule/application/pass-task.js';
import { runSchedulerTick } from '../../src/schedule/application/run-scheduler-tick.js';
import { logChore } from '../../src/tracking/application/log-chore.js';
import { undoLog } from '../../src/tracking/application/undo-log.js';
import { seedHousehold } from '../households/fixtures.js';
import { callerFor } from '../support/caller.js';
import { truncateAll } from '../support/database.js';
import { createRecordingEvents } from '../support/events.js';
import { makeUser } from '../support/factories.js';
import { type Harness, TEST_NOW } from '../support/harness.js';
import {
  createPause,
  deadlocksAmong,
  pausableDeps,
  waitUntilBlocked,
} from '../support/interleave.js';
import { createRecordingPushSender, type RecordingPushSender } from '../support/push.js';

const DATABASE_URL = process.env.TEST_DATABASE_URL;

/** Enough pooled clients for every writer in a race to hold one at the same time. */
const POOL_SIZE = 8;
const SETUP_TIMEOUT_MS = 60_000;
/**
 * How long a test waits for the second writer to park on a lock. It is an
 * upper bound, not a delay: the wait ends the moment the block is observed, and
 * a writer that never blocks — which is what a broken lock order looks like —
 * is exactly what the test then goes on to demonstrate.
 */
const BLOCK_TIMEOUT_MS = 3_000;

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
  let push: RecordingPushSender;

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
    push = createRecordingPushSender();
    const events = createRecordingEvents();
    const bus = createEventBus();
    bus.subscribe((event) => events.publish(event));
    deps = createDeps({
      db,
      clock,
      ids: createFakeIds('id'),
      tokens: createFakeTokens(),
      events: bus,
      push,
    });
    bus.subscribe(createNotificationDispatcher(deps));
    harness = { db, deps, clock, events, push, webPush: null, setInviteCodes: () => {} };
    // A cold pool opens its second connection only once a second writer asks for
    // one, which hands the first writer a head start and hides the very overlap
    // these tests exist to create.
    await Promise.all(Array.from({ length: POOL_SIZE }, () => pool.query('select 1')));
  });

  it(
    'lets two instances migrate the same empty database on boot',
    async () => {
      const bootName = `homy_boot_${randomUUID().replaceAll('-', '')}`;
      await onAdmin(`create database "${bootName}"`);
      // Two pools, the way two containers starting at once would connect.
      const pools = [
        new Pool({ connectionString: urlFor(bootName), max: 2 }),
        new Pool({ connectionString: urlFor(bootName), max: 2 }),
      ];

      try {
        await Promise.all(pools.map((booting) => booting.query('select 1')));

        const outcomes = await Promise.allSettled(
          pools.map((booting) => applyMigrations(drizzle(booting), booting)),
        );

        expect(outcomes.filter((outcome) => outcome.status === 'rejected')).toEqual([]);
        // Each committed migration ran exactly once, not once per instance.
        const applied = await pools[0]?.query<{ tag: string }>(
          'select hash from drizzle.__drizzle_migrations order by created_at',
        );
        expect(applied?.rowCount).toBe(2);
      } finally {
        await Promise.all(pools.map((booting) => booting.end()));
        await onAdmin(`drop database if exists "${bootName}"`);
      }
    },
    SETUP_TIMEOUT_MS,
  );

  it('leaves exactly one owner when the owner and the heir leave at once', async () => {
    const { household, owner, members } = await seedHousehold(harness, { extraMembers: 2 });
    const heir = members[0];
    if (heir === undefined) throw new Error('expected an heir');

    const outcomes = await Promise.allSettled([
      leaveHousehold(deps, { householdId: household.id, memberId: owner.member.id }),
      leaveHousehold(deps, { householdId: household.id, memberId: heir.member.id }),
    ]);

    expect(outcomes.filter((outcome) => outcome.status === 'rejected')).toEqual([]);
    const active = await deps.repos.members.listActive(household.id);
    expect(active).toHaveLength(1);
    expect(active.filter((member) => member.role === 'owner')).toHaveLength(1);
  });

  it('hands ownership over exactly once when a leave and a removal race', async () => {
    const { household, owner, members } = await seedHousehold(harness, { extraMembers: 2 });
    const [heir, other] = members;
    if (heir === undefined || other === undefined) throw new Error('expected two members');

    // The owner walks out while removing somebody who is not the heir: in
    // either order the heir must end up owning the household, alone.
    const outcomes = await Promise.allSettled([
      leaveHousehold(deps, { householdId: household.id, memberId: owner.member.id }),
      removeMember(deps, {
        householdId: household.id,
        actorMemberId: owner.member.id,
        memberId: other.member.id,
      }),
    ]);

    expect(outcomes.filter((outcome) => outcome.status === 'rejected')).toEqual([]);
    const active = await deps.repos.members.listActive(household.id);
    expect(active.map((member) => member.id)).toEqual([heir.member.id]);
    expect(active.filter((member) => member.role === 'owner')).toHaveLength(1);
  });

  it('makes exactly one owner when two people join an ownerless household at once', async () => {
    // Deliberately set up with the fewest possible statements: the closer
    // together the two joins start, the more of their transactions genuinely
    // overlap, which is the whole point of this file.
    await db.execute(
      sql.raw(
        `insert into "household" (id, name, timezone, invite_code)
         values ('household-empty', 'Casa Sola', 'UTC', 'ABC23456')`,
      ),
    );
    await db.execute(
      sql.raw(
        `insert into "user" (id, name, email)
         values ('joiner-1', 'First', 'first@homy.test'), ('joiner-2', 'Second', 'second@homy.test')`,
      ),
    );

    const outcomes = await Promise.allSettled([
      joinHousehold(deps, { userId: 'joiner-1', code: 'ABC23456' }),
      joinHousehold(deps, { userId: 'joiner-2', code: 'ABC23456' }),
    ]);

    expect(outcomes.filter((outcome) => outcome.status === 'rejected')).toEqual([]);
    const active = await deps.repos.members.listActive('household-empty');
    expect(active).toHaveLength(2);
    // Whoever the lock lets in first inherits the empty household; the other
    // one arrives to a household that already has an owner.
    expect(active.filter((member) => member.role === 'owner')).toHaveLength(1);
  });

  it('answers two simultaneous first joins with the same single membership', async () => {
    const { household } = await seedHousehold(harness, { inviteCode: 'ABC23456' });
    const newcomer = await makeUser(db);

    const outcomes = await Promise.allSettled([
      joinHousehold(deps, { userId: newcomer.id, code: 'ABC23456' }),
      joinHousehold(deps, { userId: newcomer.id, code: 'ABC23456' }),
    ]);

    expect(outcomes.filter((outcome) => outcome.status === 'rejected')).toEqual([]);
    const memberships = outcomes.flatMap((outcome) =>
      outcome.status === 'fulfilled' ? [outcome.value.member.id] : [],
    );
    expect(new Set(memberships).size).toBe(1);
    expect(await deps.repos.members.listActive(household.id)).toHaveLength(2);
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

  interface PassSetup {
    readonly passerIsOwner: boolean;
  }

  /**
   * A member with exactly one pass worth of points and a task of their own to
   * spend them on: the errand pays 20, the rotating chore costs 2 × 10.
   */
  async function readyToPass({ passerIsOwner }: PassSetup) {
    const { household, owner, members } = await seedHousehold(harness, { extraMembers: 1 });
    const other = members[0];
    if (other === undefined) throw new Error('expected another member');
    const passer = passerIsOwner ? owner : other;
    const receiver = passerIsOwner ? other : owner;

    const ownerCaller = callerFor(deps, owner.user.id);
    const errand = await ownerCaller.chores.create({ householdId: household.id, ...ERRAND });
    const funding = await callerFor(deps, passer.user.id).tracking.log({
      choreId: errand.chore.id,
      source: 'app',
    });
    const chore = await ownerCaller.chores.create({
      householdId: household.id,
      ...DISHES,
      name: 'Sweep',
      assignment: {
        mode: 'rotate',
        memberIds: [passer.member.id, receiver.member.id],
        period: 'occurrence',
      },
    });
    expect(chore.openTask?.assigneeId).toBe(passer.member.id);
    expect(await deps.repos.points.balanceOf(passer.member.id)).toBe(20);

    return { household, owner, other, passer, receiver, chore, funding, task: chore.openTask };
  }

  // Passing writes a `points_entry`, which takes a foreign-key lock on the
  // household row. A departure that held that row for update at the same moment
  // closed the cycle, and Postgres broke it with a 500 in somebody's face.
  it('lets a member pass a task while they are walking out of the household', async () => {
    const { household, passer, task } = await readyToPass({ passerIsOwner: true });
    const pause = createPause();

    const passing = passTask(pausableDeps(deps, db, { afterMemberLock: pause.hold }), {
      taskId: task?.id ?? '',
      userId: passer.user.id,
    });
    await pause.reached;
    const leaving = leaveHousehold(deps, {
      householdId: household.id,
      memberId: passer.member.id,
    });
    // The departure parks on the membership row the pass is holding.
    expect(await waitUntilBlocked(pool, BLOCK_TIMEOUT_MS)).toBe(true);
    pause.release();

    const outcomes = await Promise.allSettled([passing, leaving]);

    expect(deadlocksAmong(outcomes)).toEqual([]);
    expect(outcomes.filter((outcome) => outcome.status === 'rejected')).toEqual([]);
    expect(await deps.repos.members.listActive(household.id)).toHaveLength(1);
  });

  it('lets a member pass a task while the owner is removing them', async () => {
    const { household, owner, passer, task } = await readyToPass({ passerIsOwner: false });
    const pause = createPause();

    const passing = passTask(pausableDeps(deps, db, { afterMemberLock: pause.hold }), {
      taskId: task?.id ?? '',
      userId: passer.user.id,
    });
    await pause.reached;
    const removing = removeMember(deps, {
      householdId: household.id,
      actorMemberId: owner.member.id,
      memberId: passer.member.id,
    });
    expect(await waitUntilBlocked(pool, BLOCK_TIMEOUT_MS)).toBe(true);
    pause.release();

    const outcomes = await Promise.allSettled([passing, removing]);

    expect(deadlocksAmong(outcomes)).toEqual([]);
    expect(outcomes.filter((outcome) => outcome.status === 'rejected')).toEqual([]);
    expect(await deps.repos.members.listActive(household.id)).toHaveLength(1);
  });

  // Both of these spend the same member's points, and each read the balance
  // before the other wrote: whichever order they land in, only one can be paid
  // for, and the member can never end up owing the household.
  it('lets a member either undo a log or pay for a pass, never both', async () => {
    const { owner, task, funding } = await readyToPass({ passerIsOwner: true });
    const pause = createPause();

    const undoing = undoLog(pausableDeps(deps, db, { afterBalanceRead: pause.hold }), {
      logId: funding.log.id,
      userId: owner.user.id,
    });
    await pause.reached;
    const passing = passTask(deps, { taskId: task?.id ?? '', userId: owner.user.id });
    await waitUntilBlocked(pool, BLOCK_TIMEOUT_MS);
    pause.release();

    const outcomes = await Promise.allSettled([undoing, passing]);

    expect(deadlocksAmong(outcomes)).toEqual([]);
    expect(outcomes.filter((outcome) => outcome.status === 'fulfilled')).toHaveLength(1);
    expect(await deps.repos.points.balanceOf(owner.member.id)).toBe(0);
  });

  // The undo withdraws the successor its own log created; the pass pays for
  // that very task. Nobody may be charged for a task that is then deleted.
  it('never withdraws a task while somebody is paying to pass it on', async () => {
    const { household, owner, members } = await seedHousehold(harness, { extraMembers: 1 });
    const passer = members[0];
    if (passer === undefined) throw new Error('expected another member');
    const ownerCaller = callerFor(deps, owner.user.id);
    const passerCaller = callerFor(deps, passer.user.id);
    // One pass worth of points for the member the next occurrence will fall to.
    const errand = await ownerCaller.chores.create({ householdId: household.id, ...ERRAND });
    await passerCaller.tracking.log({ choreId: errand.chore.id, source: 'app' });
    const chore = await ownerCaller.chores.create({
      householdId: household.id,
      ...DISHES,
      name: 'Sweep',
      assignment: {
        mode: 'rotate',
        memberIds: [owner.member.id, passer.member.id],
        period: 'occurrence',
      },
    });
    // The owner's log hands the next occurrence to the passer, who can afford it.
    const logged = await ownerCaller.tracking.log({ choreId: chore.chore.id, source: 'app' });
    const successor = logged.nextTask;
    expect(successor?.assigneeId).toBe(passer.member.id);
    const pause = createPause();

    const undoing = undoLog(pausableDeps(deps, db, { beforeTaskDelete: pause.hold }), {
      logId: logged.log.id,
      userId: owner.user.id,
    });
    await pause.reached;
    const passing = passTask(deps, { taskId: successor?.id ?? '', userId: passer.user.id });
    await waitUntilBlocked(pool, BLOCK_TIMEOUT_MS);
    pause.release();

    const outcomes = await Promise.allSettled([undoing, passing]);

    expect(deadlocksAmong(outcomes)).toEqual([]);
    const ledger = await deps.repos.points.listForMember({
      householdId: household.id,
      memberId: passer.member.id,
      limit: 50,
    });
    const paid = ledger.entries.filter((entry) => entry.reason === 'pass_spent');
    // Every pass that was charged for still has the task it bought.
    for (const entry of paid) {
      expect(await deps.repos.tasks.findById(entry.refId ?? '')).not.toBeNull();
    }
  });

  it('does not deadlock when a chore is logged while its task is passed', async () => {
    const { chore, passer, receiver, task } = await readyToPass({ passerIsOwner: true });
    const pause = createPause();

    const logging = logChore(pausableDeps(deps, db, { afterChoreLock: pause.hold }), {
      choreId: chore.chore.id,
      userId: receiver.user.id,
      source: 'app',
    });
    await pause.reached;
    const passing = passTask(deps, { taskId: task?.id ?? '', userId: passer.user.id });
    await waitUntilBlocked(pool, BLOCK_TIMEOUT_MS);
    pause.release();

    const outcomes = await Promise.allSettled([logging, passing]);

    expect(deadlocksAmong(outcomes)).toEqual([]);
    expect(outcomes[0]?.status).toBe('fulfilled');
  });

  it('does not deadlock when a chore is logged while an older log is undone', async () => {
    const { household, owner, members } = await seedHousehold(harness, { extraMembers: 1 });
    const other = members[0];
    if (other === undefined) throw new Error('expected another member');
    const caller = callerFor(deps, owner.user.id);
    const chore = await caller.chores.create({ householdId: household.id, ...DISHES });
    const logged = await caller.tracking.log({ choreId: chore.chore.id, source: 'app' });
    const pause = createPause();

    const logging = logChore(pausableDeps(deps, db, { afterChoreLock: pause.hold }), {
      choreId: chore.chore.id,
      userId: other.user.id,
      source: 'app',
    });
    await pause.reached;
    const undoing = undoLog(deps, { logId: logged.log.id, userId: owner.user.id });
    expect(await waitUntilBlocked(pool, BLOCK_TIMEOUT_MS)).toBe(true);
    pause.release();

    const outcomes = await Promise.allSettled([logging, undoing]);

    expect(deadlocksAmong(outcomes)).toEqual([]);
    expect(outcomes.filter((outcome) => outcome.status === 'rejected')).toEqual([]);
    // One log stands, one is undone, and the chore still has its single task.
    expect(await deps.repos.tasks.findOpenByChore(chore.chore.id)).not.toBeNull();
  });

  describe('the scheduler', () => {
    /** A daily chore due today, past its reminder time, with a device to reach. */
    async function readyToRemind() {
      const seeded = await seedHousehold(harness);
      const caller = callerFor(deps, seeded.owner.user.id);
      await caller.me.registerPushToken({ token: 'device-owner', platform: 'android' });
      // 12:00 in Madrid on the 19th: past the 09:00 default reminder time.
      clock.set('2026-09-19T10:00:00Z');
      const chore = await caller.chores.create({
        householdId: seeded.household.id,
        ...DISHES,
        reminderTime: null,
      });
      push.clear();
      return { ...seeded, caller, chore: chore.chore, task: chore.openTask };
    }

    function runner(options: { readonly deps: AppDeps; readonly onError?: (e: unknown) => void }) {
      return startSchedulerRunner({
        deps: options.deps,
        pool,
        // Long enough that only the explicit `tickOnce` calls ever run.
        intervalMs: 60 * 60 * 1000,
        log: () => {},
        onError: options.onError ?? (() => {}),
      });
    }

    it('lets only one instance hold the scheduler lock', async () => {
      await readyToRemind();
      const instance = runner({ deps });
      // A second instance, represented by the connection that holds the lock.
      const other = await pool.connect();

      try {
        await other.query('select pg_try_advisory_lock($1)', [SCHEDULER_LOCK_KEY]);
        expect(await instance.tickOnce()).toBeNull();
        expect(push.sent).toEqual([]);

        await other.query('select pg_advisory_unlock($1)', [SCHEDULER_LOCK_KEY]);
        const result = await instance.tickOnce();
        expect(result?.remindedTaskIds).toHaveLength(1);
      } finally {
        other.release(true);
        await instance.stop();
      }
    });

    it('gives the lock back even when the tick throws', async () => {
      await readyToRemind();
      const errors: unknown[] = [];
      const broken: AppDeps = {
        ...deps,
        repos: {
          ...deps.repos,
          chores: {
            ...deps.repos.chores,
            listRecurringWithoutOpenTask: async () => {
              throw new Error('the database went away mid-tick');
            },
          },
        },
      };
      const failing = runner({ deps: broken, onError: (error) => errors.push(error) });
      const healthy = runner({ deps });

      try {
        expect(await failing.tickOnce()).toBeNull();
        expect(errors).toHaveLength(1);

        // If the lock had leaked, this would be refused forever.
        const result = await healthy.tickOnce();
        expect(result?.remindedTaskIds).toHaveLength(1);
      } finally {
        await failing.stop();
        await healthy.stop();
      }
    });

    it('reminds a task once even when two ticks run at the same time', async () => {
      const { task } = await readyToRemind();

      const outcomes = await Promise.all([
        runSchedulerTick(deps, clock.now()),
        runSchedulerTick(deps, clock.now()),
      ]);

      expect(outcomes.flatMap((outcome) => outcome.remindedTaskIds)).toEqual([task?.id]);
      expect(push.ofKind('reminder')).toHaveLength(1);
    });

    it('materialises a lost task once when a tick and a log overlap', async () => {
      const { chore, owner, caller } = await readyToRemind();
      await deps.repos.tasks.deleteOpenByChore(chore.id);
      const pause = createPause();

      const logging = logChore(pausableDeps(deps, db, { afterChoreLock: pause.hold }), {
        choreId: chore.id,
        userId: owner.user.id,
        source: 'app',
      });
      await pause.reached;
      // The tick wants the same chore row, to put the missing task back.
      const ticking = runSchedulerTick(deps, clock.now());
      expect(await waitUntilBlocked(pool, BLOCK_TIMEOUT_MS)).toBe(true);
      pause.release();

      const outcomes = await Promise.allSettled([logging, ticking]);

      expect(deadlocksAmong(outcomes)).toEqual([]);
      expect(outcomes.filter((outcome) => outcome.status === 'rejected')).toEqual([]);
      expect(await deps.repos.tasks.findOpenByChore(chore.id)).not.toBeNull();
      expect(await caller.tasks.list({ householdId: chore.householdId })).toMatchObject({
        overdue: [],
      });
      const open = await deps.repos.tasks.listOpen(chore.householdId);
      expect(open).toHaveLength(1);
    });

    it('does not deadlock when a reminder is claimed while the chore is logged', async () => {
      const { chore, owner, task } = await readyToRemind();
      const pause = createPause();

      // The log holds the chore row and is about to close the very task the
      // tick is about to claim a reminder for.
      const logging = logChore(pausableDeps(deps, db, { beforeTaskComplete: pause.hold }), {
        choreId: chore.id,
        userId: owner.user.id,
        source: 'app',
      });
      await pause.reached;
      const ticking = runSchedulerTick(deps, clock.now());
      const reminded = await ticking;
      pause.release();

      const outcomes = await Promise.allSettled([logging]);

      expect(deadlocksAmong(outcomes)).toEqual([]);
      expect(outcomes.filter((outcome) => outcome.status === 'rejected')).toEqual([]);
      expect(reminded.remindedTaskIds).toEqual([task?.id]);
      // The chore was logged, and still has exactly one open task afterwards.
      expect(await deps.repos.tasks.listOpen(chore.householdId)).toHaveLength(1);
      expect(await deps.repos.logs.listRecentByChore(chore.id, 10)).toHaveLength(1);
    });
  });

  // The code is looked up before the household row is held, so a removal that
  // commits in between hands the joiner a household whose code has changed —
  // the very code the removal exists to take away from them.
  it('keeps a removed member out when their old code was already in flight', async () => {
    const { household, owner, members } = await seedHousehold(harness, {
      inviteCode: 'ABC23456',
      extraMembers: 1,
    });
    const target = members[0];
    if (target === undefined) throw new Error('expected a member to remove');
    const pause = createPause();

    const joining = joinHousehold(pausableDeps(deps, db, { afterInviteLookup: pause.hold }), {
      userId: target.user.id,
      code: 'ABC23456',
    });
    await pause.reached;
    const rotated = await removeMember(deps, {
      householdId: household.id,
      actorMemberId: owner.member.id,
      memberId: target.member.id,
    });
    pause.release();

    await expect(joining).rejects.toMatchObject({ reason: 'invalid_invite_code' });
    expect(rotated.inviteCode).not.toBe('ABC23456');
    const active = await deps.repos.members.listActive(household.id);
    expect(active.map((member) => member.id)).toEqual([owner.member.id]);
  });
});
