import type { ChoreInput } from '@hofy/domain';
import { describe, expect, it } from 'vitest';
import { seedHousehold } from '../households/fixtures.js';
import { callerFor, expectTrpcFailure } from '../support/caller.js';
import { makeUser } from '../support/factories.js';
import { useHarness } from '../support/harness.js';

const harness = useHarness();

const DISHES = {
  name: 'Wash the dishes',
  iconKey: 'dishes',
  area: 'kitchen',
  points: 10,
  recurrence: null,
  assignment: { mode: 'anyone' },
  reminderTime: null,
} satisfies ChoreInput;

const MINUTE_MS = 60 * 1000;
const DAY_MS = 24 * 60 * MINUTE_MS;

describe('tracking.log', () => {
  it('earns the chore points and moves the balance', async () => {
    const { deps } = harness();
    const { household, owner } = await seedHousehold(harness());
    const caller = callerFor(deps, owner.user.id);
    const chore = await caller.chores.create({ householdId: household.id, ...DISHES });

    const result = await caller.tracking.log({ choreId: chore.chore.id, source: 'app' });

    expect(result).toMatchObject({
      pointsEarned: 10,
      passBonus: 0,
      balance: 10,
      duplicate: false,
      completedTask: null,
      nextTask: null,
    });
    expect(result.log.source).toBe('app');
    expect(result.streak).toEqual({ memberId: owner.member.id, length: 1 });
    expect(await caller.points.balances({ householdId: household.id })).toMatchObject([
      { memberId: owner.member.id, points: 10 },
    ]);
  });

  it('treats a second tap within a minute as the same log and writes nothing', async () => {
    const { deps, clock } = harness();
    const { household, owner } = await seedHousehold(harness());
    const caller = callerFor(deps, owner.user.id);
    const chore = await caller.chores.create({ householdId: household.id, ...DISHES });

    const first = await caller.tracking.log({ choreId: chore.chore.id, source: 'app' });
    clock.advance(30 * 1000);
    const second = await caller.tracking.log({ choreId: chore.chore.id, source: 'qr' });

    expect(second.duplicate).toBe(true);
    expect(second.log.id).toBe(first.log.id);
    expect(second.balance).toBe(10);
    expect(harness().events.ofType('chore_logged')).toHaveLength(1);
  });

  it('accepts the same chore again once the duplicate window has passed', async () => {
    const { deps, clock } = harness();
    const { household, owner } = await seedHousehold(harness());
    const caller = callerFor(deps, owner.user.id);
    const chore = await caller.chores.create({ householdId: household.id, ...DISHES });

    await caller.tracking.log({ choreId: chore.chore.id, source: 'app' });
    clock.advance(2 * MINUTE_MS);
    const second = await caller.tracking.log({ choreId: chore.chore.id, source: 'app' });

    expect(second.duplicate).toBe(false);
    expect(second.balance).toBe(20);
    expect(second.streak).toEqual({ memberId: owner.member.id, length: 2 });
  });

  // "The same tap twice" is about when the chore was done, not about which log
  // arrived last: a resubmitted backdated log must not be paid a second time.
  it('catches a resubmitted backdated log even though a newer log exists', async () => {
    const { deps, clock } = harness();
    const { household, owner } = await seedHousehold(harness());
    const caller = callerFor(deps, owner.user.id);
    const chore = await caller.chores.create({ householdId: household.id, ...DISHES });
    const twoDaysAgo = new Date(clock.now().getTime() - 2 * DAY_MS);

    const backdated = await caller.tracking.log({
      choreId: chore.chore.id,
      source: 'app',
      doneAt: twoDaysAgo,
    });
    clock.advance(2 * MINUTE_MS);
    await caller.tracking.log({ choreId: chore.chore.id, source: 'app' });
    const resubmitted = await caller.tracking.log({
      choreId: chore.chore.id,
      source: 'app',
      doneAt: twoDaysAgo,
    });

    expect(resubmitted).toMatchObject({ duplicate: true, balance: 20 });
    expect(resubmitted.log.id).toBe(backdated.log.id);
    expect(harness().events.ofType('chore_logged')).toHaveLength(2);
  });

  it('accepts a backdated log up to a week and refuses anything further out', async () => {
    const { deps, clock } = harness();
    const { household, owner } = await seedHousehold(harness());
    const caller = callerFor(deps, owner.user.id);
    const chore = await caller.chores.create({ householdId: household.id, ...DISHES });
    const now = clock.now();

    const backdated = await caller.tracking.log({
      choreId: chore.chore.id,
      source: 'app',
      doneAt: new Date(now.getTime() - 6 * DAY_MS),
    });
    expect(backdated.log.doneAt).toEqual(new Date(now.getTime() - 6 * DAY_MS));

    await expectTrpcFailure(
      caller.tracking.log({
        choreId: chore.chore.id,
        source: 'app',
        doneAt: new Date(now.getTime() - 8 * DAY_MS),
      }),
      'BAD_REQUEST',
      'done_at_out_of_range',
    );
    await expectTrpcFailure(
      caller.tracking.log({
        choreId: chore.chore.id,
        source: 'app',
        doneAt: new Date(now.getTime() + MINUTE_MS),
      }),
      'BAD_REQUEST',
      'done_at_out_of_range',
    );
  });

  it('refuses to log an archived chore', async () => {
    const { deps } = harness();
    const { household, owner } = await seedHousehold(harness());
    const caller = callerFor(deps, owner.user.id);
    const chore = await caller.chores.create({ householdId: household.id, ...DISHES });
    await caller.chores.archive({ householdId: household.id, choreId: chore.chore.id });

    await expectTrpcFailure(
      caller.tracking.log({ choreId: chore.chore.id, source: 'app' }),
      'BAD_REQUEST',
      'chore_archived',
    );
  });

  it('publishes one chore_logged event after the write', async () => {
    const { deps } = harness();
    const { household, owner } = await seedHousehold(harness());
    const caller = callerFor(deps, owner.user.id);
    const chore = await caller.chores.create({ householdId: household.id, ...DISHES });

    const result = await caller.tracking.log({ choreId: chore.chore.id, source: 'widget' });

    expect(harness().events.ofType('chore_logged')).toEqual([
      {
        type: 'chore_logged',
        householdId: household.id,
        choreId: chore.chore.id,
        logId: result.log.id,
        memberId: owner.member.id,
        taskId: null,
        source: 'widget',
        points: 10,
        passBonus: 0,
        passedFromId: null,
        streakLength: 1,
        doneAt: result.log.doneAt,
      },
    ]);
  });

  it('never lets a failing subscriber fail the log', async () => {
    const { deps } = harness();
    const { household, owner } = await seedHousehold(harness());
    const angry = {
      ...deps,
      events: {
        publish: () => {
          throw new Error('subscriber on fire');
        },
      },
    };
    const caller = callerFor(angry, owner.user.id);
    const chore = await caller.chores.create({ householdId: household.id, ...DISHES });

    await expect(
      caller.tracking.log({ choreId: chore.chore.id, source: 'app' }),
    ).resolves.toMatchObject({ pointsEarned: 10 });
  });
});

describe('tracking.log with a scheduled task', () => {
  it('completes the open task and floats an interval chore from the completion', async () => {
    const { deps, clock } = harness();
    const { household, owner } = await seedHousehold(harness());
    const caller = callerFor(deps, owner.user.id);
    const chore = await caller.chores.create({
      householdId: household.id,
      ...DISHES,
      recurrence: { kind: 'interval', everyDays: 3 },
    });
    // Two days late: the next one is three days from today, not from the due date.
    clock.set('2026-09-21T09:00:00.000Z');

    const result = await caller.tracking.log({ choreId: chore.chore.id, source: 'app' });

    expect(result.completedTask).toMatchObject({
      id: chore.openTask?.id,
      status: 'done',
      completedLogId: result.log.id,
    });
    expect(result.nextTask?.dueOn).toBe('2026-09-24');
  });

  it('puts a weekly chore on its next weekday, counted in the household timezone', async () => {
    const { deps, clock } = harness();
    const { household, owner } = await seedHousehold(harness());
    const caller = callerFor(deps, owner.user.id);
    const chore = await caller.chores.create({
      householdId: household.id,
      ...DISHES,
      // Mondays; today (2026-09-19) is a Saturday, so the first one is the 21st.
      recurrence: { kind: 'weekly', weekdays: [1] },
    });
    expect(chore.openTask?.dueOn).toBe('2026-09-21');

    // 23:30 UTC on Sunday is already Monday the 28th in Madrid, so that Monday
    // is spent and the next one is a week later. Read in UTC it would be today.
    clock.set('2026-09-27T23:30:00.000Z');
    const result = await caller.tracking.log({ choreId: chore.chore.id, source: 'app' });

    expect(result.nextTask?.dueOn).toBe('2026-10-05');
  });

  it('keeps a monthly chore on its day of the month, counted in the household timezone', async () => {
    const { deps, clock } = harness();
    const { household, owner } = await seedHousehold(harness());
    const caller = callerFor(deps, owner.user.id);
    const chore = await caller.chores.create({
      householdId: household.id,
      ...DISHES,
      recurrence: { kind: 'monthly', dayOfMonth: 20 },
    });
    expect(chore.openTask?.dueOn).toBe('2026-09-20');

    // 2026-10-19 23:30 UTC is the 20th in Madrid: this month's slot is done.
    clock.set('2026-10-19T23:30:00.000Z');
    const result = await caller.tracking.log({ choreId: chore.chore.id, source: 'app' });

    expect(result.nextTask?.dueOn).toBe('2026-11-20');
  });

  it('rotates by occurrence across three members', async () => {
    const { deps, clock } = harness();
    const { household, owner, members } = await seedHousehold(harness(), { extraMembers: 2 });
    const rotation = [owner.member.id, ...members.map((entry) => entry.member.id)];
    const caller = callerFor(deps, owner.user.id);
    const chore = await caller.chores.create({
      householdId: household.id,
      ...DISHES,
      recurrence: { kind: 'interval', everyDays: 1 },
      assignment: { mode: 'rotate', memberIds: rotation, period: 'occurrence' },
    });

    const assignees = [chore.openTask?.assigneeId];
    for (let turn = 0; turn < 3; turn += 1) {
      clock.advance(DAY_MS);
      const result = await caller.tracking.log({ choreId: chore.chore.id, source: 'app' });
      assignees.push(result.nextTask?.assigneeId);
    }

    expect(assignees).toEqual([rotation[0], rotation[1], rotation[2], rotation[0]]);
  });

  it('skips a member who left the household when rotating', async () => {
    const { deps, clock } = harness();
    const { household, owner, members } = await seedHousehold(harness(), { extraMembers: 2 });
    const [second, third] = members;
    if (second === undefined || third === undefined) throw new Error('expected two extra members');
    const rotation = [owner.member.id, second.member.id, third.member.id];
    const caller = callerFor(deps, owner.user.id);
    const chore = await caller.chores.create({
      householdId: household.id,
      ...DISHES,
      recurrence: { kind: 'interval', everyDays: 1 },
      assignment: { mode: 'rotate', memberIds: rotation, period: 'occurrence' },
    });

    await callerFor(deps, second.user.id).households.leave({ householdId: household.id });
    clock.advance(DAY_MS);
    const result = await caller.tracking.log({ choreId: chore.chore.id, source: 'app' });

    expect(result.nextTask?.assigneeId).toBe(third.member.id);
  });

  it('lets anyone close a task assigned to somebody else', async () => {
    const { deps, clock } = harness();
    const { household, owner, members } = await seedHousehold(harness(), { extraMembers: 1 });
    const other = members[0];
    if (other === undefined) throw new Error('expected an extra member');
    const caller = callerFor(deps, owner.user.id);
    const chore = await caller.chores.create({
      householdId: household.id,
      ...DISHES,
      recurrence: { kind: 'interval', everyDays: 1 },
      assignment: { mode: 'fixed', memberId: owner.member.id },
    });

    clock.advance(DAY_MS);
    const result = await callerFor(deps, other.user.id).tracking.log({
      choreId: chore.chore.id,
      source: 'app',
    });

    expect(result.log.memberId).toBe(other.member.id);
    expect(result.balance).toBe(10);
    // The rotation is unaffected: the next one is still the assignee's.
    expect(result.nextTask?.assigneeId).toBe(owner.member.id);
  });
});

describe('tracking.logByQr', () => {
  it('logs the chore behind the sticker token', async () => {
    const { deps } = harness();
    const { household, owner } = await seedHousehold(harness());
    const caller = callerFor(deps, owner.user.id);
    const chore = await caller.chores.create({ householdId: household.id, ...DISHES });

    const result = await caller.tracking.logByQr({ token: chore.chore.qrToken, source: 'qr' });

    expect(result.log.choreId).toBe(chore.chore.id);
    expect(result.log.source).toBe('qr');
  });

  it('accepts the deep link a phone camera hands over', async () => {
    const { deps } = harness();
    const { household, owner } = await seedHousehold(harness());
    const caller = callerFor(deps, owner.user.id);
    const chore = await caller.chores.create({ householdId: household.id, ...DISHES });

    const result = await caller.tracking.logByQr({
      token: `hofy://q/${chore.chore.qrToken}`,
      source: 'link',
    });

    expect(result.log.choreId).toBe(chore.chore.id);
  });

  // A sticker is a public thing, so a scan by an outsider must read exactly like
  // a scan of a token nobody ever issued (spec §9).
  it('refuses a scanner from outside the household', async () => {
    const { deps, db } = harness();
    const { household, owner } = await seedHousehold(harness());
    const caller = callerFor(deps, owner.user.id);
    const chore = await caller.chores.create({ householdId: household.id, ...DISHES });
    const stranger = await makeUser(db);

    await expectTrpcFailure(
      callerFor(deps, stranger.id).tracking.logByQr({
        token: chore.chore.qrToken,
        source: 'qr',
      }),
      'NOT_FOUND',
      'chore_not_found',
    );
  });

  it('reports an unknown token as a missing chore', async () => {
    const { deps } = harness();
    const { owner } = await seedHousehold(harness());

    await expectTrpcFailure(
      callerFor(deps, owner.user.id).tracking.logByQr({
        token: 'qrtokennobodyissued00',
        source: 'qr',
      }),
      'NOT_FOUND',
      'chore_not_found',
    );
  });
});
