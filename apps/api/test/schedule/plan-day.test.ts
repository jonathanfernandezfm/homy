import type { ChoreInput } from '@homy/domain';
import { describe, expect, it } from 'vitest';
import { seedHousehold } from '../households/fixtures.js';
import { callerFor, expectTrpcFailure } from '../support/caller.js';
import { makeUser } from '../support/factories.js';
import { useHarness } from '../support/harness.js';

const harness = useHarness();

const DAY_MS = 24 * 60 * 60 * 1000;

// The harness clock starts on Saturday 2026-09-19, midday in Madrid.
const TODAY = '2026-09-19';

/** Wednesdays, so on the harness's Saturday its task is four days away. */
const WEEKLY = {
  name: 'Mop the floors',
  iconKey: 'mop',
  area: 'cleaning',
  points: 20,
  recurrence: { kind: 'weekly', weekdays: [3] },
  assignment: { mode: 'anyone' },
  reminderTime: null,
} satisfies ChoreInput;

const DAILY = {
  ...WEEKLY,
  name: 'Wash the dishes',
  iconKey: 'dishes',
  area: 'kitchen',
  points: 10,
  recurrence: { kind: 'interval', everyDays: 1 },
} satisfies ChoreInput;

const ONE_OFF = {
  ...WEEKLY,
  name: 'Clean the oven',
  iconKey: 'cooking-pot',
  area: 'kitchen',
  recurrence: null,
} satisfies ChoreInput;

/** A household with an owner who plans and a second member to plan for. */
async function seedPlanners() {
  const { deps } = harness();
  const seeded = await seedHousehold(harness(), { extraMembers: 1 });
  const helper = seeded.members[0];
  if (helper === undefined) throw new Error('expected a second member');
  return {
    ...seeded,
    helper,
    planner: callerFor(deps, seeded.owner.user.id),
    householdId: seeded.household.id,
  };
}

describe('tasks.planDay', () => {
  it('pulls a task due later into today and hands it to the chosen member', async () => {
    const { planner, helper, householdId } = await seedPlanners();
    const chore = await planner.chores.create({ householdId, ...WEEKLY });
    expect(chore.openTask?.dueOn).toBe('2026-09-23');

    const planned = await planner.tasks.planDay({
      householdId,
      assigneeId: helper.member.id,
      choreIds: [chore.chore.id],
    });

    expect(planned.tasks).toEqual([
      expect.objectContaining({
        // The same task, moved: a chore never has two open tasks.
        id: chore.openTask?.id,
        dueOn: TODAY,
        scheduledDueOn: '2026-09-23',
        assigneeId: helper.member.id,
        status: 'open',
      }),
    ]);
    const groups = await planner.tasks.list({ householdId });
    expect(groups.today.map((entry) => entry.task.id)).toEqual([chore.openTask?.id]);
    expect(groups.upcoming).toEqual([]);
  });

  it('only changes who does a task that is already due today', async () => {
    const { planner, helper, householdId } = await seedPlanners();
    const chore = await planner.chores.create({ householdId, ...DAILY });

    const planned = await planner.tasks.planDay({
      householdId,
      assigneeId: helper.member.id,
      choreIds: [chore.chore.id],
    });

    expect(planned.tasks).toEqual([
      expect.objectContaining({
        id: chore.openTask?.id,
        dueOn: TODAY,
        scheduledDueOn: null,
        assigneeId: helper.member.id,
      }),
    ]);
  });

  it('leaves an overdue task overdue', async () => {
    const { clock } = harness();
    const { planner, helper, householdId } = await seedPlanners();
    const chore = await planner.chores.create({ householdId, ...DAILY });
    clock.advance(2 * DAY_MS);

    const planned = await planner.tasks.planDay({
      householdId,
      assigneeId: helper.member.id,
      choreIds: [chore.chore.id],
    });

    expect(planned.tasks[0]).toMatchObject({
      dueOn: TODAY,
      scheduledDueOn: null,
      assigneeId: helper.member.id,
    });
  });

  it('puts a chore that does not repeat on today once, and nothing after it', async () => {
    const { deps } = harness();
    const { planner, helper, householdId } = await seedPlanners();
    const chore = await planner.chores.create({ householdId, ...ONE_OFF });
    expect(chore.openTask).toBeNull();

    const planned = await planner.tasks.planDay({
      householdId,
      assigneeId: helper.member.id,
      choreIds: [chore.chore.id],
    });
    expect(planned.tasks).toEqual([
      expect.objectContaining({
        choreId: chore.chore.id,
        dueOn: TODAY,
        scheduledDueOn: null,
        assigneeId: helper.member.id,
        status: 'open',
      }),
    ]);

    const done = await callerFor(deps, helper.user.id).tracking.log({
      choreId: chore.chore.id,
      source: 'app',
    });
    expect(done.completedTask?.id).toBe(planned.tasks[0]?.id);
    expect(done.nextTask).toBeNull();
    const groups = await planner.tasks.list({ householdId });
    expect([...groups.overdue, ...groups.today, ...groups.upcoming]).toEqual([]);
  });

  it('counts a Saturday chore done early as that Saturday, not the next one', async () => {
    const { clock } = harness();
    const { planner, owner, householdId } = await seedPlanners();
    // Created on Sunday, so its first slot is next Saturday.
    clock.advance(DAY_MS);
    const chore = await planner.chores.create({
      householdId,
      ...WEEKLY,
      recurrence: { kind: 'weekly', weekdays: [6] },
    });
    expect(chore.openTask?.dueOn).toBe('2026-09-26');

    // Wednesday: plan it for yourself and do it.
    clock.advance(3 * DAY_MS);
    await planner.tasks.planDay({
      householdId,
      assigneeId: owner.member.id,
      choreIds: [chore.chore.id],
    });
    const done = await planner.tracking.log({ choreId: chore.chore.id, source: 'app' });

    expect(done.completedTask).toMatchObject({ dueOn: '2026-09-23', scheduledDueOn: '2026-09-26' });
    expect(done.nextTask?.dueOn).toBe('2026-10-03');
  });

  describe('when the chore is edited after planning', () => {
    const SATURDAYS = {
      ...WEEKLY,
      recurrence: { kind: 'weekly', weekdays: [6] },
    } satisfies ChoreInput;

    /** A Saturday chore created on Sunday, planned for the helper on Wednesday. */
    async function planSaturdayChoreOnWednesday() {
      const { clock } = harness();
      const seeded = await seedPlanners();
      clock.advance(DAY_MS);
      const chore = await seeded.planner.chores.create({
        householdId: seeded.householdId,
        ...SATURDAYS,
      });
      clock.advance(3 * DAY_MS);
      await seeded.planner.tasks.planDay({
        householdId: seeded.householdId,
        assigneeId: seeded.helper.member.id,
        choreIds: [chore.chore.id],
      });
      return { ...seeded, choreId: chore.chore.id };
    }

    it('keeps the covered slot when only who does it changes', async () => {
      const { planner, owner, helper, householdId, choreId } = await planSaturdayChoreOnWednesday();

      const edited = await planner.chores.update({
        householdId,
        choreId,
        ...SATURDAYS,
        assignment: {
          mode: 'rotate',
          memberIds: [owner.member.id, helper.member.id],
          period: 'occurrence',
        },
      });
      expect(edited.openTask).toMatchObject({
        dueOn: '2026-09-23',
        scheduledDueOn: '2026-09-26',
      });
      const done = await planner.tracking.log({ choreId, source: 'app' });

      expect(done.nextTask?.dueOn).toBe('2026-10-03');
    });

    it('drops the plan when the calendar itself changes', async () => {
      const { planner, householdId, choreId } = await planSaturdayChoreOnWednesday();

      const edited = await planner.chores.update({
        householdId,
        choreId,
        ...SATURDAYS,
        recurrence: { kind: 'weekly', weekdays: [5] },
      });

      expect(edited.openTask).toMatchObject({ dueOn: '2026-09-25', scheduledDueOn: null });
    });
  });

  it('keeps the first slot when a planned task is planned again', async () => {
    const { clock } = harness();
    const { planner, owner, helper, householdId } = await seedPlanners();
    const chore = await planner.chores.create({ householdId, ...WEEKLY });
    await planner.tasks.planDay({
      householdId,
      assigneeId: helper.member.id,
      choreIds: [chore.chore.id],
    });

    clock.advance(DAY_MS);
    const replanned = await planner.tasks.planDay({
      householdId,
      assigneeId: owner.member.id,
      choreIds: [chore.chore.id],
    });

    expect(replanned.tasks[0]).toMatchObject({
      dueOn: TODAY,
      scheduledDueOn: '2026-09-23',
      assigneeId: owner.member.id,
    });
  });

  it('plans several chores at once, each once', async () => {
    const { planner, helper, householdId } = await seedPlanners();
    const weekly = await planner.chores.create({ householdId, ...WEEKLY });
    const oneOff = await planner.chores.create({ householdId, ...ONE_OFF });

    const planned = await planner.tasks.planDay({
      householdId,
      assigneeId: helper.member.id,
      choreIds: [oneOff.chore.id, weekly.chore.id, oneOff.chore.id],
    });

    expect(planned.tasks.map((task) => task.choreId)).toEqual([oneOff.chore.id, weekly.chore.id]);
    const groups = await planner.tasks.list({ householdId });
    expect(groups.today).toHaveLength(2);
  });

  it('is free and leaves the rotation where it was', async () => {
    const { deps } = harness();
    const { planner, owner, helper, householdId } = await seedPlanners();
    const chore = await planner.chores.create({
      householdId,
      ...WEEKLY,
      assignment: {
        mode: 'rotate',
        memberIds: [owner.member.id, helper.member.id],
        period: 'occurrence',
      },
    });
    const before = await deps.repos.chores.findById(chore.chore.id);

    await planner.tasks.planDay({
      householdId,
      assigneeId: helper.member.id,
      choreIds: [chore.chore.id],
    });

    const after = await deps.repos.chores.findById(chore.chore.id);
    expect(after?.rotationCursor).toBe(before?.rotationCursor);
    const ledger = await planner.points.ledger({ householdId });
    expect(ledger.entries).toEqual([]);
  });

  it('publishes day_planned once the plan is durable', async () => {
    const { planner, owner, helper, householdId } = await seedPlanners();
    const weekly = await planner.chores.create({ householdId, ...WEEKLY });
    const oneOff = await planner.chores.create({ householdId, ...ONE_OFF });

    const planned = await planner.tasks.planDay({
      householdId,
      assigneeId: helper.member.id,
      choreIds: [weekly.chore.id, oneOff.chore.id],
    });

    expect(harness().events.ofType('day_planned')).toEqual([
      expect.objectContaining({
        type: 'day_planned',
        householdId,
        plannerMemberId: owner.member.id,
        assigneeId: helper.member.id,
        choreIds: [weekly.chore.id, oneOff.chore.id],
        taskIds: planned.tasks.map((task) => task.id),
        plannedOn: TODAY,
      }),
    ]);
  });

  describe('refuses', () => {
    it('a caller who is not a member of the household', async () => {
      const { deps, db } = harness();
      const { planner, helper, householdId } = await seedPlanners();
      const chore = await planner.chores.create({ householdId, ...WEEKLY });
      const stranger = await makeUser(db, { name: 'Stranger' });

      await expectTrpcFailure(
        callerFor(deps, stranger.id).tasks.planDay({
          householdId,
          assigneeId: helper.member.id,
          choreIds: [chore.chore.id],
        }),
        'FORBIDDEN',
        'not_a_member',
      );
    });

    it('an assignee who left the household', async () => {
      const { deps, clock } = harness();
      const { planner, helper, householdId } = await seedPlanners();
      const chore = await planner.chores.create({ householdId, ...WEEKLY });
      await deps.repos.members.markLeft(helper.member.id, clock.now());

      await expectTrpcFailure(
        planner.tasks.planDay({
          householdId,
          assigneeId: helper.member.id,
          choreIds: [chore.chore.id],
        }),
        'NOT_FOUND',
        'member_not_found',
      );
    });

    it('an assignee from another household', async () => {
      const { planner, householdId } = await seedPlanners();
      const chore = await planner.chores.create({ householdId, ...WEEKLY });
      const elsewhere = await seedHousehold(harness(), { name: 'Elsewhere' });

      await expectTrpcFailure(
        planner.tasks.planDay({
          householdId,
          assigneeId: elsewhere.owner.member.id,
          choreIds: [chore.chore.id],
        }),
        'NOT_FOUND',
        'member_not_found',
      );
    });

    it('a retired chore, and plans none of the others', async () => {
      const { planner, helper, householdId } = await seedPlanners();
      const kept = await planner.chores.create({ householdId, ...WEEKLY });
      const retired = await planner.chores.create({ householdId, ...DAILY });
      await planner.chores.archive({ householdId, choreId: retired.chore.id });

      await expectTrpcFailure(
        planner.tasks.planDay({
          householdId,
          assigneeId: helper.member.id,
          choreIds: [kept.chore.id, retired.chore.id],
        }),
        'BAD_REQUEST',
        'chore_archived',
      );
      const groups = await planner.tasks.list({ householdId });
      expect(groups.upcoming.map((entry) => entry.task)).toEqual([
        expect.objectContaining({ id: kept.openTask?.id, dueOn: '2026-09-23', assigneeId: null }),
      ]);
    });

    it('a chore from another household', async () => {
      const { deps } = harness();
      const { planner, helper, householdId } = await seedPlanners();
      const elsewhere = await seedHousehold(harness(), { name: 'Elsewhere' });
      const foreign = await callerFor(deps, elsewhere.owner.user.id).chores.create({
        householdId: elsewhere.household.id,
        ...WEEKLY,
      });

      await expectTrpcFailure(
        planner.tasks.planDay({
          householdId,
          assigneeId: helper.member.id,
          choreIds: [foreign.chore.id],
        }),
        'NOT_FOUND',
        'chore_not_found',
      );
    });

    it('an empty plan', async () => {
      const { planner, helper, householdId } = await seedPlanners();

      await expect(
        planner.tasks.planDay({ householdId, assigneeId: helper.member.id, choreIds: [] }),
      ).rejects.toMatchObject({ code: 'BAD_REQUEST' });
    });
  });
});
