import type { ChoreInput } from '@hofy/domain';
import { describe, expect, it } from 'vitest';
import { runSchedulerTick } from '../../src/schedule/application/run-scheduler-tick.js';
import { seedHousehold } from '../households/fixtures.js';
import { callerFor } from '../support/caller.js';
import { useHarness } from '../support/harness.js';

const harness = useHarness();

const DAILY = {
  name: 'Wash the dishes',
  iconKey: 'dishes',
  area: 'kitchen',
  points: 10,
  recurrence: { kind: 'interval', everyDays: 1 },
  assignment: { mode: 'anyone' },
  reminderTime: null,
} satisfies ChoreInput;

/** Runs the tick at the clock's current instant, the way the runner does. */
async function tick() {
  const { deps, clock } = harness();
  return runSchedulerTick(deps, clock.now());
}

async function giveDevice(userId: string) {
  await callerFor(harness().deps, userId).me.registerPushToken({
    token: `device-${userId}`,
    platform: 'android',
  });
}

describe('scheduler tick: materialisation safety net', () => {
  it('gives a recurring chore that somehow lost its task a new one, exactly once', async () => {
    const { deps } = harness();
    const { household, owner } = await seedHousehold(harness());
    const caller = callerFor(deps, owner.user.id);
    const chore = await caller.chores.create({ householdId: household.id, ...DAILY });
    // Whatever lost it — a crash between two writes, a hand-edited database.
    await deps.repos.tasks.deleteOpenByChore(chore.chore.id);
    expect(await deps.repos.tasks.findOpenByChore(chore.chore.id)).toBeNull();

    const first = await tick();
    const second = await tick();

    expect(first.materializedChoreIds).toEqual([chore.chore.id]);
    expect(second.materializedChoreIds).toEqual([]);
    const open = await deps.repos.tasks.findOpenByChore(chore.chore.id);
    expect(open).toMatchObject({ dueOn: '2026-09-19', status: 'open' });
  });

  it('leaves a chore that does not repeat, and one that was archived, alone', async () => {
    const { deps } = harness();
    const { household, owner } = await seedHousehold(harness());
    const caller = callerFor(deps, owner.user.id);
    await caller.chores.create({ householdId: household.id, ...DAILY, recurrence: null });
    const archived = await caller.chores.create({
      householdId: household.id,
      ...DAILY,
      name: 'Mow the lawn',
    });
    await caller.chores.archive({ householdId: household.id, choreId: archived.chore.id });

    const result = await tick();

    expect(result.materializedChoreIds).toEqual([]);
    expect(await deps.repos.tasks.findOpenByChore(archived.chore.id)).toBeNull();
  });
});

describe('scheduler tick: reminders', () => {
  it('waits for the household’s own reminder time, read in its own zone', async () => {
    const { deps, clock, push } = harness();
    const { household, owner } = await seedHousehold(harness());
    await giveDevice(owner.user.id);
    clock.set('2026-09-19T06:00:00Z'); // 08:00 in Madrid, on the 19th.
    await callerFor(deps, owner.user.id).chores.create({ householdId: household.id, ...DAILY });
    push.clear();

    const early = await tick();
    expect(early.remindedTaskIds).toEqual([]);
    expect(push.sent).toEqual([]);

    clock.set('2026-09-19T07:00:00Z'); // 09:00 in Madrid.
    const due = await tick();

    expect(due.remindedTaskIds).toHaveLength(1);
    expect(push.sent).toHaveLength(1);
    expect(push.sent[0]).toMatchObject({
      token: `device-${owner.user.id}`,
      data: { kind: 'reminder', householdId: household.id },
    });
    expect(push.sent[0]?.title.toLowerCase()).toContain('today');
  });

  it('keeps two households on their own calendars either side of midnight UTC', async () => {
    const { deps, clock, push } = harness();
    const madrid = await seedHousehold(harness(), { name: 'Madrid' });
    const newYork = await seedHousehold(harness(), {
      name: 'New York',
      timezone: 'America/New_York',
    });
    await giveDevice(madrid.owner.user.id);
    await giveDevice(newYork.owner.user.id);
    // 15:00 in Madrid and 09:00 in New York: both due on their local 19th.
    clock.set('2026-09-19T13:00:00Z');
    await callerFor(deps, madrid.owner.user.id).chores.create({
      householdId: madrid.household.id,
      ...DAILY,
    });
    await callerFor(deps, newYork.owner.user.id).chores.create({
      householdId: newYork.household.id,
      ...DAILY,
    });
    push.clear();

    // 00:30 on the 20th in Madrid — a new local day, hours before 09:00 — while
    // New York is still on the evening of the 19th, long past its own 09:00.
    clock.set('2026-09-19T22:30:00Z');
    await tick();

    expect(push.sent.map((message) => message.token)).toEqual([`device-${newYork.owner.user.id}`]);
  });

  it('follows a household through a daylight-saving change', async () => {
    const { deps, clock, push } = harness();
    const { household, owner } = await seedHousehold(harness());
    const caller = callerFor(deps, owner.user.id);
    await giveDevice(owner.user.id);

    // Summer time: 09:00 in Madrid is 07:00 UTC.
    clock.set('2026-09-21T07:00:00Z');
    const summer = await caller.chores.create({ householdId: household.id, ...DAILY });
    push.clear();
    expect((await tick()).remindedTaskIds).toEqual([summer.openTask?.id]);

    // Winter time, after the last Sunday of October: 09:00 in Madrid is 08:00
    // UTC, so the instant that used to be the reminder time is now too early.
    clock.set('2026-10-27T06:00:00Z');
    const winter = await caller.chores.create({
      householdId: household.id,
      ...DAILY,
      name: 'Sweep the hallway',
    });
    push.clear();

    clock.set('2026-10-27T07:00:00Z'); // 08:00 in Madrid.
    expect((await tick()).remindedTaskIds).toEqual([]);

    clock.set('2026-10-27T08:00:00Z'); // 09:00 in Madrid.
    expect((await tick()).remindedTaskIds).toEqual([winter.openTask?.id]);
    expect(push.sent).toHaveLength(1);
  });

  it('reminds at most once per local day, and again the next one', async () => {
    const { deps, clock, push } = harness();
    const { household, owner } = await seedHousehold(harness());
    await giveDevice(owner.user.id);
    clock.set('2026-09-19T06:00:00Z');
    await callerFor(deps, owner.user.id).chores.create({ householdId: household.id, ...DAILY });
    clock.set('2026-09-19T07:00:00Z');
    push.clear();

    await tick();
    await tick();
    clock.set('2026-09-19T18:00:00Z');
    await tick();
    expect(push.sent).toHaveLength(1);

    // The next local morning, still unfinished, it speaks up once more.
    clock.set('2026-09-20T07:30:00Z');
    await tick();
    expect(push.sent).toHaveLength(2);
    expect(push.sent[1]?.title.toLowerCase()).toContain('waiting');
  });

  it('gives up three days after the due date', async () => {
    const { deps, clock, push } = harness();
    const { household, owner } = await seedHousehold(harness());
    await giveDevice(owner.user.id);
    clock.set('2026-09-19T06:00:00Z');
    await callerFor(deps, owner.user.id).chores.create({ householdId: household.id, ...DAILY });
    push.clear();

    for (const day of ['19', '20', '21', '22', '23', '24']) {
      clock.set(`2026-09-${day}T07:00:00Z`);
      await tick();
    }

    // Due the 19th: reminded on the 19th, 20th, 21st and 22nd, then never again.
    expect(push.sent).toHaveLength(4);
  });

  it('reminds only the assignee when a task has one', async () => {
    const { deps, clock, push } = harness();
    const { household, owner, members } = await seedHousehold(harness(), { extraMembers: 1 });
    const other = members[0];
    if (other === undefined) throw new Error('expected another member');
    await giveDevice(owner.user.id);
    await giveDevice(other.user.id);
    clock.set('2026-09-19T06:00:00Z');
    await callerFor(deps, owner.user.id).chores.create({
      householdId: household.id,
      ...DAILY,
      assignment: { mode: 'fixed', memberId: other.member.id },
    });
    push.clear();

    clock.set('2026-09-19T07:00:00Z');
    await tick();

    expect(push.sent.map((message) => message.token)).toEqual([`device-${other.user.id}`]);
  });

  it('reminds every active member when nobody owns the task', async () => {
    const { deps, clock, push } = harness();
    const { household, owner, members } = await seedHousehold(harness(), { extraMembers: 2 });
    const [first, second] = members;
    if (first === undefined || second === undefined) throw new Error('expected two members');
    await giveDevice(owner.user.id);
    await giveDevice(first.user.id);
    await giveDevice(second.user.id);
    // One of them wants no reminders; another walks out entirely.
    await callerFor(deps, first.user.id).notifications.setPrefs({
      householdId: household.id,
      notifyReminders: false,
    });
    clock.set('2026-09-19T06:00:00Z');
    await callerFor(deps, owner.user.id).chores.create({ householdId: household.id, ...DAILY });
    await callerFor(deps, second.user.id).households.leave({ householdId: household.id });
    push.clear();

    clock.set('2026-09-19T07:00:00Z');
    await tick();

    expect(push.sent.map((message) => message.token)).toEqual([`device-${owner.user.id}`]);
  });

  it('says nothing about a chore that was archived under its task', async () => {
    const { deps, clock, push } = harness();
    const { household, owner } = await seedHousehold(harness());
    await giveDevice(owner.user.id);
    clock.set('2026-09-19T06:00:00Z');
    const chore = await callerFor(deps, owner.user.id).chores.create({
      householdId: household.id,
      ...DAILY,
    });
    // Archiving clears the open task; the tick must not resurrect or ring it.
    await callerFor(deps, owner.user.id).chores.archive({
      householdId: household.id,
      choreId: chore.chore.id,
    });
    push.clear();

    clock.set('2026-09-19T07:00:00Z');
    const result = await tick();

    expect(result).toEqual({ materializedChoreIds: [], remindedTaskIds: [] });
    expect(push.sent).toEqual([]);
  });

  it('prefers the chore’s own reminder time over the household default', async () => {
    const { deps, clock, push } = harness();
    const { household, owner } = await seedHousehold(harness());
    await giveDevice(owner.user.id);
    clock.set('2026-09-19T06:00:00Z');
    await callerFor(deps, owner.user.id).chores.create({
      householdId: household.id,
      ...DAILY,
      reminderTime: '20:00',
    });
    push.clear();

    clock.set('2026-09-19T07:00:00Z'); // 09:00 in Madrid: the household default.
    expect((await tick()).remindedTaskIds).toEqual([]);

    clock.set('2026-09-19T18:00:00Z'); // 20:00 in Madrid.
    expect((await tick()).remindedTaskIds).toHaveLength(1);
  });

  it('carries on reminding when the push service is down', async () => {
    const { deps, clock, push } = harness();
    const { household, owner } = await seedHousehold(harness());
    await giveDevice(owner.user.id);
    clock.set('2026-09-19T06:00:00Z');
    await callerFor(deps, owner.user.id).chores.create({ householdId: household.id, ...DAILY });
    push.failWith(new Error('Expo is unreachable'));

    clock.set('2026-09-19T07:00:00Z');
    const result = await tick();

    expect(result.remindedTaskIds).toHaveLength(1);
  });
});
