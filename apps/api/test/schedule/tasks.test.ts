import type { ChoreInput } from '@hofy/domain';
import { describe, expect, it } from 'vitest';
import { type SeededMember, seedHousehold } from '../households/fixtures.js';
import { callerFor, expectTrpcFailure } from '../support/caller.js';
import { useHarness } from '../support/harness.js';

const harness = useHarness();

const DAY_MS = 24 * 60 * 60 * 1000;

const DISHES = {
  name: 'Wash the dishes',
  iconKey: 'dishes',
  area: 'kitchen',
  points: 10,
  recurrence: { kind: 'interval', everyDays: 1 },
  assignment: { mode: 'anyone' },
  reminderTime: null,
} satisfies ChoreInput;

/** A one-off, richly paid chore, used to put points in somebody's pocket. */
const ERRAND = {
  name: 'Big shop',
  iconKey: 'groceries',
  area: 'errands',
  points: 50,
  recurrence: null,
  assignment: { mode: 'anyone' },
  reminderTime: null,
} satisfies ChoreInput;

interface Rotation {
  readonly householdId: string;
  readonly choreId: string;
  readonly taskId: string;
  readonly memberIds: readonly string[];
}

/** A rotating chore whose first task belongs to `owner`, who can afford to pass it. */
async function seedRotation(
  members: readonly SeededMember[],
  householdId: string,
  fund = true,
): Promise<Rotation> {
  const { deps } = harness();
  const [first] = members;
  if (first === undefined) throw new Error('expected an owner');
  const caller = callerFor(deps, first.user.id);

  if (fund) {
    const errand = await caller.chores.create({ householdId, ...ERRAND });
    await caller.tracking.log({ choreId: errand.chore.id, source: 'app' });
  }

  const memberIds = members.map((entry) => entry.member.id);
  const chore = await caller.chores.create({
    householdId,
    ...DISHES,
    assignment: { mode: 'rotate', memberIds, period: 'occurrence' },
  });
  const taskId = chore.openTask?.id;
  if (taskId === undefined) throw new Error('expected an open task');

  return { householdId, choreId: chore.chore.id, taskId, memberIds };
}

describe('tasks.list', () => {
  it('groups open tasks into overdue, today and upcoming', async () => {
    const { deps, clock } = harness();
    const { household, owner } = await seedHousehold(harness());
    const caller = callerFor(deps, owner.user.id);
    await caller.chores.create({
      householdId: household.id,
      ...DISHES,
      name: 'Daily',
      recurrence: { kind: 'interval', everyDays: 1 },
    });
    await caller.chores.create({
      householdId: household.id,
      ...DISHES,
      name: 'Weekly',
      recurrence: { kind: 'weekly', weekdays: [1] },
    });

    // A day on, the daily task is overdue and Monday's is still ahead.
    clock.advance(DAY_MS);
    const groups = await caller.tasks.list({ householdId: household.id });

    expect(groups.overdue.map((entry) => entry.chore.name)).toEqual(['Daily']);
    expect(groups.today).toEqual([]);
    expect(groups.upcoming.map((entry) => entry.chore.name)).toEqual(['Weekly']);
    expect(groups.overdue[0]?.task.dueOn).toBe('2026-09-19');
  });

  it('names the assignee and prices a pass for the caller', async () => {
    const { deps } = harness();
    const { household, owner, members } = await seedHousehold(harness(), { extraMembers: 1 });
    const rotation = await seedRotation([owner, ...members], household.id);

    const mine = await callerFor(deps, owner.user.id).tasks.list({ householdId: household.id });
    const theirs = await callerFor(deps, members[0]?.user.id ?? '').tasks.list({
      householdId: household.id,
    });
    const mineTask = mine.today.find((entry) => entry.task.id === rotation.taskId);
    const theirsTask = theirs.today.find((entry) => entry.task.id === rotation.taskId);

    expect(mineTask?.assignee).toMatchObject({ id: owner.member.id, name: 'Owner' });
    expect(mineTask).toMatchObject({ canPass: true, passCost: 20 });
    // Only the assignee may pass, so the other member is told the price but not offered it.
    expect(theirsTask).toMatchObject({ canPass: false, passCost: 20 });
  });
});

describe('tasks.pass', () => {
  it('charges twice the chore points and hands the task to the next member', async () => {
    const { deps } = harness();
    const { household, owner, members } = await seedHousehold(harness(), { extraMembers: 2 });
    const receiver = members[0];
    if (receiver === undefined) throw new Error('expected a receiver');
    const rotation = await seedRotation([owner, ...members], household.id);

    const result = await callerFor(deps, owner.user.id).tasks.pass({ taskId: rotation.taskId });

    expect(result).toMatchObject({ receiverId: receiver.member.id, cost: 20, balance: 30 });
    expect(result.task).toMatchObject({
      assigneeId: receiver.member.id,
      passedFromId: owner.member.id,
      passCost: 20,
      status: 'open',
    });
    const balances = await callerFor(deps, owner.user.id).points.balances({
      householdId: household.id,
    });
    expect(balances.find((entry) => entry.memberId === owner.member.id)?.points).toBe(30);
  });

  it('publishes task_passed once the pass is durable', async () => {
    const { deps } = harness();
    const { household, owner, members } = await seedHousehold(harness(), { extraMembers: 2 });
    const rotation = await seedRotation([owner, ...members], household.id);

    await callerFor(deps, owner.user.id).tasks.pass({ taskId: rotation.taskId });

    expect(harness().events.ofType('task_passed')).toMatchObject([
      {
        type: 'task_passed',
        householdId: household.id,
        taskId: rotation.taskId,
        choreId: rotation.choreId,
        fromMemberId: owner.member.id,
        toMemberId: members[0]?.member.id,
        cost: 20,
        dueOn: '2026-09-19',
      },
    ]);
  });

  it('gives the receiver the bonus and the next turn as well', async () => {
    const { deps, clock } = harness();
    const { household, owner, members } = await seedHousehold(harness(), { extraMembers: 2 });
    const receiver = members[0];
    if (receiver === undefined) throw new Error('expected a receiver');
    const rotation = await seedRotation([owner, ...members], household.id);
    await callerFor(deps, owner.user.id).tasks.pass({ taskId: rotation.taskId });

    clock.advance(DAY_MS);
    const done = await callerFor(deps, receiver.user.id).tracking.log({
      choreId: rotation.choreId,
      source: 'app',
    });

    expect(done).toMatchObject({ pointsEarned: 10, passBonus: 10, balance: 20 });
    // Passing never moves the cursor, so the rescued turn is followed by their own.
    expect(done.nextTask?.assigneeId).toBe(receiver.member.id);
  });

  it('pays no bonus when the passer takes their own task back', async () => {
    const { deps, clock } = harness();
    const { household, owner, members } = await seedHousehold(harness(), { extraMembers: 2 });
    const rotation = await seedRotation([owner, ...members], household.id);
    await callerFor(deps, owner.user.id).tasks.pass({ taskId: rotation.taskId });

    clock.advance(DAY_MS);
    const done = await callerFor(deps, owner.user.id).tracking.log({
      choreId: rotation.choreId,
      source: 'app',
    });

    expect(done).toMatchObject({ pointsEarned: 10, passBonus: 0, balance: 40 });
  });

  it('refuses a task that is not the caller’s to pass', async () => {
    const { deps } = harness();
    const { household, owner, members } = await seedHousehold(harness(), { extraMembers: 2 });
    const other = members[0];
    if (other === undefined) throw new Error('expected another member');
    const rotation = await seedRotation([owner, ...members], household.id);

    await expectTrpcFailure(
      callerFor(deps, other.user.id).tasks.pass({ taskId: rotation.taskId }),
      'FORBIDDEN',
      'not_assignee',
    );
  });

  it('refuses to pass a chore nobody takes turns at', async () => {
    const { deps } = harness();
    const { household, owner } = await seedHousehold(harness());
    const caller = callerFor(deps, owner.user.id);
    const errand = await caller.chores.create({ householdId: household.id, ...ERRAND });
    await caller.tracking.log({ choreId: errand.chore.id, source: 'app' });
    const chore = await caller.chores.create({
      householdId: household.id,
      ...DISHES,
      assignment: { mode: 'fixed', memberId: owner.member.id },
    });
    const taskId = chore.openTask?.id ?? '';

    await expectTrpcFailure(caller.tasks.pass({ taskId }), 'BAD_REQUEST', 'not_rotating');
  });

  it('refuses a second pass of the same task', async () => {
    const { deps } = harness();
    const { household, owner, members } = await seedHousehold(harness(), { extraMembers: 2 });
    const receiver = members[0];
    if (receiver === undefined) throw new Error('expected a receiver');
    const rotation = await seedRotation([owner, ...members], household.id);
    await callerFor(deps, owner.user.id).tasks.pass({ taskId: rotation.taskId });

    // Even the receiver, who is now the assignee, cannot pass it back.
    await expectTrpcFailure(
      callerFor(deps, receiver.user.id).tasks.pass({ taskId: rotation.taskId }),
      'BAD_REQUEST',
      'already_passed',
    );
  });

  it('refuses a pass nobody can pay for', async () => {
    const { deps } = harness();
    const { household, owner, members } = await seedHousehold(harness(), { extraMembers: 2 });
    const rotation = await seedRotation([owner, ...members], household.id, false);

    await expectTrpcFailure(
      callerFor(deps, owner.user.id).tasks.pass({ taskId: rotation.taskId }),
      'BAD_REQUEST',
      'insufficient_points',
    );
  });

  it('refuses a pass with nobody to pass to', async () => {
    const { deps } = harness();
    const { household, owner } = await seedHousehold(harness());
    const rotation = await seedRotation([owner], household.id);

    await expectTrpcFailure(
      callerFor(deps, owner.user.id).tasks.pass({ taskId: rotation.taskId }),
      'BAD_REQUEST',
      'no_receiver',
    );
  });

  it('refuses to pass a task that has already been done', async () => {
    const { deps, clock } = harness();
    const { household, owner, members } = await seedHousehold(harness(), { extraMembers: 2 });
    const rotation = await seedRotation([owner, ...members], household.id);
    clock.advance(DAY_MS);
    await callerFor(deps, owner.user.id).tracking.log({
      choreId: rotation.choreId,
      source: 'app',
    });

    await expectTrpcFailure(
      callerFor(deps, owner.user.id).tasks.pass({ taskId: rotation.taskId }),
      'BAD_REQUEST',
      'task_not_open',
    );
  });

  // PGlite runs transactions one after another, so this says what happens when
  // the second pass reads a task the first one already handed over — it does
  // not exercise the row lock. That is proved against a real server in
  // `test/integration/concurrency.pg.test.ts`.
  it('refuses a second pass issued before the first was acknowledged', async () => {
    const { deps } = harness();
    const { household, owner, members } = await seedHousehold(harness(), { extraMembers: 2 });
    const rotation = await seedRotation([owner, ...members], household.id);
    const caller = callerFor(deps, owner.user.id);

    const outcomes = await Promise.allSettled([
      caller.tasks.pass({ taskId: rotation.taskId }),
      caller.tasks.pass({ taskId: rotation.taskId }),
    ]);

    expect(outcomes.filter((outcome) => outcome.status === 'fulfilled')).toHaveLength(1);
    const rejected = outcomes.find((outcome) => outcome.status === 'rejected');
    // The loser reads the task only after the winner committed, and by then it
    // belongs to the receiver — which the domain reports before "already passed".
    expect((rejected as PromiseRejectedResult).reason).toMatchObject({
      message: 'not_assignee',
    });
    // One pass, charged once.
    const ledger = await caller.points.ledger({ householdId: household.id });
    expect(ledger.entries.filter((entry) => entry.reason === 'pass_spent')).toHaveLength(1);
  });
});
