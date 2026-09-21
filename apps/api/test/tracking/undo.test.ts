import type { ChoreInput } from '@homy/domain';
import { describe, expect, it } from 'vitest';
import { seedHousehold } from '../households/fixtures.js';
import { callerFor, expectTrpcFailure } from '../support/caller.js';
import { useHarness } from '../support/harness.js';

const harness = useHarness();

const DAY_MS = 24 * 60 * 60 * 1000;

const DISHES = {
  name: 'Wash the dishes',
  iconKey: 'dishes',
  area: 'kitchen',
  points: 10,
  recurrence: { kind: 'interval', everyDays: 3 },
  assignment: { mode: 'anyone' },
  reminderTime: null,
} satisfies ChoreInput;

/** A one-off, richly paid chore, used to put points in somebody's pocket. */
const ERRAND = {
  ...DISHES,
  name: 'Big shop',
  points: 20,
  recurrence: null,
} satisfies ChoreInput;

describe('tracking.undo', () => {
  it('gives back the points, reopens the task and withdraws the successor', async () => {
    const { deps } = harness();
    const { household, owner } = await seedHousehold(harness());
    const caller = callerFor(deps, owner.user.id);
    const chore = await caller.chores.create({ householdId: household.id, ...DISHES });
    const logged = await caller.tracking.log({ choreId: chore.chore.id, source: 'app' });

    const undone = await caller.tracking.undo({ logId: logged.log.id });

    expect(undone).toMatchObject({
      pointsReversed: 10,
      balance: 0,
      removedTaskId: logged.nextTask?.id,
    });
    expect(undone.log.undoneAt).toBeInstanceOf(Date);
    expect(undone.reopenedTask).toMatchObject({
      id: chore.openTask?.id,
      status: 'open',
      completedLogId: null,
    });

    const groups = await caller.tasks.list({ householdId: household.id });
    expect([...groups.overdue, ...groups.today, ...groups.upcoming].map((e) => e.task.id)).toEqual([
      chore.openTask?.id,
    ]);
  });

  it('forgets the undone log everywhere it was counted', async () => {
    const { deps } = harness();
    const { household, owner } = await seedHousehold(harness());
    const caller = callerFor(deps, owner.user.id);
    const chore = await caller.chores.create({
      householdId: household.id,
      ...DISHES,
      recurrence: null,
    });
    const logged = await caller.tracking.log({ choreId: chore.chore.id, source: 'app' });

    await caller.tracking.undo({ logId: logged.log.id });
    const [entry] = await caller.chores.list({ householdId: household.id });

    expect(entry?.lastLog).toBeNull();
    expect(await caller.points.balances({ householdId: household.id })).toMatchObject([
      { memberId: owner.member.id, points: 0 },
    ]);
    // And the chore can be logged again straight away, without tripping the
    // duplicate guard on a log that no longer counts.
    const again = await caller.tracking.log({ choreId: chore.chore.id, source: 'app' });
    expect(again).toMatchObject({ duplicate: false, balance: 10 });
  });

  it('takes back the pass bonus as well', async () => {
    const { deps, clock } = harness();
    const { household, owner, members } = await seedHousehold(harness(), { extraMembers: 1 });
    const receiver = members[0];
    if (receiver === undefined) throw new Error('expected a receiver');
    const ownerCaller = callerFor(deps, owner.user.id);
    const errand = await ownerCaller.chores.create({
      householdId: household.id,
      ...DISHES,
      name: 'Big shop',
      points: 50,
      recurrence: null,
    });
    await ownerCaller.tracking.log({ choreId: errand.chore.id, source: 'app' });
    const chore = await ownerCaller.chores.create({
      householdId: household.id,
      ...DISHES,
      recurrence: { kind: 'interval', everyDays: 1 },
      assignment: {
        mode: 'rotate',
        memberIds: [owner.member.id, receiver.member.id],
        period: 'occurrence',
      },
    });
    await ownerCaller.tasks.pass({ taskId: chore.openTask?.id ?? '' });

    clock.advance(DAY_MS);
    const receiverCaller = callerFor(deps, receiver.user.id);
    const logged = await receiverCaller.tracking.log({ choreId: chore.chore.id, source: 'app' });
    expect(logged).toMatchObject({ pointsEarned: 10, passBonus: 10, balance: 20 });

    const undone = await receiverCaller.tracking.undo({ logId: logged.log.id });

    expect(undone).toMatchObject({ pointsReversed: 20, balance: 0 });
    // The passed task comes back exactly as it was handed over.
    expect(undone.reopenedTask).toMatchObject({
      passedFromId: owner.member.id,
      passCost: 20,
      assigneeId: receiver.member.id,
      status: 'open',
    });
  });

  it('only gives the points back when the chore was logged again since', async () => {
    const { deps, clock } = harness();
    const { household, owner } = await seedHousehold(harness());
    const caller = callerFor(deps, owner.user.id);
    const chore = await caller.chores.create({ householdId: household.id, ...DISHES });
    const first = await caller.tracking.log({ choreId: chore.chore.id, source: 'app' });
    clock.advance(2 * 60 * 1000);
    const second = await caller.tracking.log({ choreId: chore.chore.id, source: 'app' });

    const undone = await caller.tracking.undo({ logId: first.log.id });

    expect(undone).toMatchObject({ pointsReversed: 10, balance: 10, removedTaskId: null });
    expect(undone.reopenedTask).toBeNull();
    // The schedule still reflects the later log, untouched.
    const groups = await caller.tasks.list({ householdId: household.id });
    expect([...groups.overdue, ...groups.today, ...groups.upcoming].map((e) => e.task.id)).toEqual([
      second.nextTask?.id,
    ]);
  });

  it('publishes log_undone', async () => {
    const { deps } = harness();
    const { household, owner } = await seedHousehold(harness());
    const caller = callerFor(deps, owner.user.id);
    const chore = await caller.chores.create({ householdId: household.id, ...DISHES });
    const logged = await caller.tracking.log({ choreId: chore.chore.id, source: 'app' });

    await caller.tracking.undo({ logId: logged.log.id });

    expect(harness().events.ofType('log_undone')).toMatchObject([
      {
        type: 'log_undone',
        householdId: household.id,
        logId: logged.log.id,
        choreId: chore.chore.id,
        memberId: owner.member.id,
        pointsReversed: 10,
      },
    ]);
  });

  it('closes the window after a day', async () => {
    const { deps, clock } = harness();
    const { household, owner } = await seedHousehold(harness());
    const caller = callerFor(deps, owner.user.id);
    const chore = await caller.chores.create({ householdId: household.id, ...DISHES });
    const logged = await caller.tracking.log({ choreId: chore.chore.id, source: 'app' });

    clock.advance(DAY_MS + 1000);

    await expectTrpcFailure(
      caller.tracking.undo({ logId: logged.log.id }),
      'BAD_REQUEST',
      'undo_window_expired',
    );
  });

  it('lets nobody undo somebody else’s log', async () => {
    const { deps } = harness();
    const { household, owner, members } = await seedHousehold(harness(), { extraMembers: 1 });
    const other = members[0];
    if (other === undefined) throw new Error('expected another member');
    const caller = callerFor(deps, owner.user.id);
    const chore = await caller.chores.create({ householdId: household.id, ...DISHES });
    const logged = await caller.tracking.log({ choreId: chore.chore.id, source: 'app' });

    await expectTrpcFailure(
      callerFor(deps, other.user.id).tracking.undo({ logId: logged.log.id }),
      'FORBIDDEN',
      'not_owner',
    );
  });

  it('refuses to undo the same log twice', async () => {
    const { deps } = harness();
    const { household, owner } = await seedHousehold(harness());
    const caller = callerFor(deps, owner.user.id);
    const chore = await caller.chores.create({ householdId: household.id, ...DISHES });
    const logged = await caller.tracking.log({ choreId: chore.chore.id, source: 'app' });
    await caller.tracking.undo({ logId: logged.log.id });

    await expectTrpcFailure(
      caller.tracking.undo({ logId: logged.log.id }),
      'BAD_REQUEST',
      'already_undone',
    );
  });

  // The write itself has to refuse a log that is already undone: two undos that
  // both read the log before either committed would otherwise both compensate it.
  it('lets only the first writer mark a log undone', async () => {
    const { deps } = harness();
    const { household, owner } = await seedHousehold(harness());
    const caller = callerFor(deps, owner.user.id);
    const chore = await caller.chores.create({ householdId: household.id, ...DISHES });
    const logged = await caller.tracking.log({ choreId: chore.chore.id, source: 'app' });

    const first = await deps.repos.logs.markUndone(logged.log.id, deps.clock.now());
    const second = await deps.repos.logs.markUndone(logged.log.id, deps.clock.now());

    expect(first?.undoneAt).toBeInstanceOf(Date);
    expect(second).toBeNull();
  });

  it('refuses an undo that would leave the logger owing points', async () => {
    const { deps } = harness();
    const { household, owner, members } = await seedHousehold(harness(), { extraMembers: 1 });
    const receiver = members[0];
    if (receiver === undefined) throw new Error('expected a receiver');
    const caller = callerFor(deps, owner.user.id);
    const errand = await caller.chores.create({ householdId: household.id, ...ERRAND });
    const paid = await caller.tracking.log({ choreId: errand.chore.id, source: 'app' });
    const chore = await caller.chores.create({
      householdId: household.id,
      ...DISHES,
      assignment: {
        mode: 'rotate',
        memberIds: [owner.member.id, receiver.member.id],
        period: 'occurrence',
      },
    });
    // Everything earned is spent on the pass, so taking the earnings back would
    // leave the household's ledger below zero.
    await caller.tasks.pass({ taskId: chore.openTask?.id ?? '' });

    await expectTrpcFailure(
      caller.tracking.undo({ logId: paid.log.id }),
      'BAD_REQUEST',
      'undo_would_overdraw',
    );
    const balances = await caller.points.balances({ householdId: household.id });
    expect(balances.find((entry) => entry.memberId === owner.member.id)?.points).toBe(0);
  });

  it('does not put a task back on an archived chore', async () => {
    const { deps } = harness();
    const { household, owner } = await seedHousehold(harness());
    const caller = callerFor(deps, owner.user.id);
    const chore = await caller.chores.create({ householdId: household.id, ...DISHES });
    const logged = await caller.tracking.log({ choreId: chore.chore.id, source: 'app' });
    await caller.chores.archive({ householdId: household.id, choreId: chore.chore.id });

    const undone = await caller.tracking.undo({ logId: logged.log.id });

    expect(undone).toMatchObject({ pointsReversed: 10, balance: 0 });
    expect(undone.reopenedTask).toBeNull();
    expect(await deps.repos.tasks.findOpenByChore(chore.chore.id)).toBeNull();
  });

  it('does not put a task back on a chore that stopped repeating', async () => {
    const { deps } = harness();
    const { household, owner } = await seedHousehold(harness());
    const caller = callerFor(deps, owner.user.id);
    const chore = await caller.chores.create({ householdId: household.id, ...DISHES });
    const logged = await caller.tracking.log({ choreId: chore.chore.id, source: 'app' });
    await caller.chores.update({
      householdId: household.id,
      choreId: chore.chore.id,
      ...DISHES,
      recurrence: null,
    });

    const undone = await caller.tracking.undo({ logId: logged.log.id });

    expect(undone).toMatchObject({ pointsReversed: 10, balance: 0 });
    expect(undone.reopenedTask).toBeNull();
    expect(await deps.repos.tasks.findOpenByChore(chore.chore.id)).toBeNull();
  });

  it('gives the rotation its turn back when the withdrawn task had taken one', async () => {
    const { deps, clock } = harness();
    const { household, owner, members } = await seedHousehold(harness(), { extraMembers: 1 });
    const other = members[0];
    if (other === undefined) throw new Error('expected another member');
    const caller = callerFor(deps, owner.user.id);
    const chore = await caller.chores.create({
      householdId: household.id,
      ...DISHES,
      recurrence: { kind: 'interval', everyDays: 1 },
      assignment: {
        mode: 'rotate',
        memberIds: [owner.member.id, other.member.id],
        period: 'occurrence',
      },
    });
    expect(chore.openTask?.assigneeId).toBe(owner.member.id);

    const logged = await caller.tracking.log({ choreId: chore.chore.id, source: 'app' });
    expect(logged.nextTask?.assigneeId).toBe(other.member.id);
    await caller.tracking.undo({ logId: logged.log.id });
    clock.advance(2 * 60 * 1000);
    const again = await caller.tracking.log({ choreId: chore.chore.id, source: 'app' });

    // The undone log took its successor with it, so the next turn is still theirs.
    expect(again.nextTask?.assigneeId).toBe(other.member.id);
  });

  // The successor a log withdraws is the one *that log* created by completing a
  // task. A log that closed nothing created nothing, so whatever is open came
  // from somewhere else and is none of its business.
  it('leaves a task the log never created alone', async () => {
    const { deps } = harness();
    const { household, owner } = await seedHousehold(harness());
    const caller = callerFor(deps, owner.user.id);
    // A one-off chore has no task at all, so logging it closes nothing.
    const chore = await caller.chores.create({
      householdId: household.id,
      ...DISHES,
      recurrence: null,
    });
    const logged = await caller.tracking.log({ choreId: chore.chore.id, source: 'app' });
    expect(logged.log.taskId).toBeNull();
    // Making it repeat is what puts a task on the calendar.
    const edited = await caller.chores.update({
      householdId: household.id,
      choreId: chore.chore.id,
      ...DISHES,
    });
    expect(edited.openTask?.id).toBeTypeOf('string');

    const undone = await caller.tracking.undo({ logId: logged.log.id });

    expect(undone).toMatchObject({ pointsReversed: 10, balance: 0, removedTaskId: null });
    expect(undone.reopenedTask).toBeNull();
    // A repeating chore that is not archived always has exactly one open task.
    expect(await deps.repos.tasks.findOpenByChore(chore.chore.id)).toMatchObject({
      id: edited.openTask?.id,
      status: 'open',
    });
  });

  describe('undoing two logs of the same chore in either order', () => {
    const ROTATING = {
      ...DISHES,
      recurrence: { kind: 'interval', everyDays: 1 },
    } satisfies ChoreInput;

    /**
     * A logs now and B logs backdated, so B's log is written last but reads as
     * the older completion. Undoing them in either order has to land on the same
     * calendar: the occurrence A closed, open again and still A's turn.
     */
    async function twoLogsOneChore() {
      const { deps, clock } = harness();
      const { household, owner, members } = await seedHousehold(harness(), { extraMembers: 1 });
      const other = members[0];
      if (other === undefined) throw new Error('expected another member');
      const first = callerFor(deps, owner.user.id);
      const second = callerFor(deps, other.user.id);
      const chore = await first.chores.create({
        householdId: household.id,
        ...ROTATING,
        assignment: {
          mode: 'rotate',
          memberIds: [owner.member.id, other.member.id],
          period: 'occurrence',
        },
      });
      const original = chore.openTask;
      const cursorAtStart = (await deps.repos.chores.findById(chore.chore.id))?.rotationCursor;

      const mine = await first.tracking.log({ choreId: chore.chore.id, source: 'app' });
      clock.advance(60 * 1000);
      const theirs = await second.tracking.log({
        choreId: chore.chore.id,
        source: 'app',
        doneAt: new Date(clock.now().getTime() - 2 * DAY_MS),
      });

      return { deps, chore, original, cursorAtStart, mine, theirs, first, second, owner };
    }

    /** The calendar both undo orders have to arrive at. */
    async function expectRestored(context: Awaited<ReturnType<typeof twoLogsOneChore>>) {
      const { deps, chore, original, cursorAtStart, owner } = context;

      expect(await deps.repos.tasks.findOpenByChore(chore.chore.id)).toMatchObject({
        id: original?.id,
        dueOn: original?.dueOn,
        assigneeId: owner.member.id,
        status: 'open',
        completedLogId: null,
      });
      expect((await deps.repos.chores.findById(chore.chore.id))?.rotationCursor).toBe(
        cursorAtStart,
      );
    }

    it('restores the first occurrence when the newer log is undone first', async () => {
      const context = await twoLogsOneChore();

      await context.second.tracking.undo({ logId: context.theirs.log.id });
      await context.first.tracking.undo({ logId: context.mine.log.id });

      await expectRestored(context);
    });

    it('restores the first occurrence when the older log is undone first', async () => {
      const context = await twoLogsOneChore();

      await context.first.tracking.undo({ logId: context.mine.log.id });
      await context.second.tracking.undo({ logId: context.theirs.log.id });

      await expectRestored(context);
    });

    it('stops rewinding at a task somebody paid to pass on', async () => {
      const { deps, clock } = harness();
      const { household, owner, members } = await seedHousehold(harness(), { extraMembers: 1 });
      const other = members[0];
      if (other === undefined) throw new Error('expected another member');
      const first = callerFor(deps, owner.user.id);
      const second = callerFor(deps, other.user.id);
      const rotation = {
        mode: 'rotate',
        memberIds: [owner.member.id, other.member.id],
        period: 'occurrence',
      } satisfies ChoreInput['assignment'];
      // Points for the pass, earned somewhere the rewind cannot reach.
      await first.chores
        .create({ householdId: household.id, ...ERRAND })
        .then((errand) => second.tracking.log({ choreId: errand.chore.id, source: 'app' }));
      const chore = await first.chores.create({
        householdId: household.id,
        ...ROTATING,
        assignment: rotation,
      });
      const mine = await first.tracking.log({ choreId: chore.chore.id, source: 'app' });
      const successor = mine.nextTask;
      // The successor is handed on, and paid for, before anything is undone.
      await second.tasks.pass({ taskId: successor?.id ?? '' });

      clock.advance(60 * 1000);
      const undone = await first.tracking.undo({ logId: mine.log.id });

      expect(undone).toMatchObject({ pointsReversed: 10, removedTaskId: null });
      expect(undone.reopenedTask).toBeNull();
      expect(await deps.repos.tasks.findOpenByChore(chore.chore.id)).toMatchObject({
        id: successor?.id,
        passedFromId: other.member.id,
      });
    });
  });

  it('leaves the schedule alone when a later log is the one holding it', async () => {
    const { deps, clock } = harness();
    const { household, owner, members } = await seedHousehold(harness(), { extraMembers: 1 });
    const other = members[0];
    if (other === undefined) throw new Error('expected another member');
    const caller = callerFor(deps, owner.user.id);
    const chore = await caller.chores.create({ householdId: household.id, ...DISHES });
    const mine = await caller.tracking.log({ choreId: chore.chore.id, source: 'app' });

    // Backdated, so it is written last but reads as the older completion.
    const theirs = await callerFor(deps, other.user.id).tracking.log({
      choreId: chore.chore.id,
      source: 'app',
      doneAt: new Date(clock.now().getTime() - 2 * DAY_MS),
    });
    const undone = await caller.tracking.undo({ logId: mine.log.id });

    expect(undone).toMatchObject({ pointsReversed: 10, removedTaskId: null });
    expect(undone.reopenedTask).toBeNull();
    // The successor of the log that is still standing must survive.
    expect(await deps.repos.tasks.findOpenByChore(chore.chore.id)).toMatchObject({
      id: theirs.nextTask?.id,
      status: 'open',
    });
  });
});
