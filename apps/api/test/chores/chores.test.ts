import type { ChoreInput } from '@hofy/domain';
import { describe, expect, it } from 'vitest';
import { seedHousehold } from '../households/fixtures.js';
import { callerFor, expectTrpcFailure } from '../support/caller.js';
import { makeUser } from '../support/factories.js';
import { useHarness } from '../support/harness.js';

const harness = useHarness();

const PLANTS = {
  name: 'Water the plants',
  iconKey: 'watering-can',
  area: 'outdoor',
  points: 5,
  recurrence: null,
  assignment: { mode: 'anyone' },
  reminderTime: null,
} satisfies ChoreInput;

describe('chores.create', () => {
  it('creates a one-off chore with its own QR token and no task', async () => {
    const { deps } = harness();
    const { household, owner } = await seedHousehold(harness());
    const caller = callerFor(deps, owner.user.id);

    const view = await caller.chores.create({ householdId: household.id, ...PLANTS });

    expect(view.chore).toMatchObject({
      name: 'Water the plants',
      iconKey: 'watering-can',
      area: 'outdoor',
      points: 5,
      isFavorite: false,
      archivedAt: null,
      recurrence: null,
    });
    expect(view.chore.qrToken).toMatch(/^[A-Za-z0-9_-]{16,64}$/);
    expect(view.openTask).toBeNull();
  });

  it('materializes exactly one open task due today for an interval chore', async () => {
    const { deps } = harness();
    const { household, owner } = await seedHousehold(harness());
    const caller = callerFor(deps, owner.user.id);

    const view = await caller.chores.create({
      householdId: household.id,
      ...PLANTS,
      recurrence: { kind: 'interval', everyDays: 3 },
    });

    expect(view.openTask).toMatchObject({ dueOn: '2026-09-19', status: 'open', assigneeId: null });
    const tasks = await caller.tasks.list({ householdId: household.id });
    expect(tasks.today).toHaveLength(1);
  });

  it('uses the household timezone to decide what "today" is', async () => {
    const { deps, clock } = harness();
    const { household, owner } = await seedHousehold(harness());
    // 00:30 in Madrid is still the previous day in UTC.
    clock.set('2026-09-19T22:30:00.000Z');
    const caller = callerFor(deps, owner.user.id);

    const view = await caller.chores.create({
      householdId: household.id,
      ...PLANTS,
      recurrence: { kind: 'interval', everyDays: 1 },
    });

    expect(view.openTask?.dueOn).toBe('2026-09-20');
  });

  it('places a weekly chore on the next matching weekday', async () => {
    const { deps } = harness();
    const { household, owner } = await seedHousehold(harness());
    const caller = callerFor(deps, owner.user.id);

    const view = await caller.chores.create({
      householdId: household.id,
      ...PLANTS,
      // 2026-09-19 is a Saturday, so the next Monday is the 21st.
      recurrence: { kind: 'weekly', weekdays: [1] },
    });

    expect(view.openTask?.dueOn).toBe('2026-09-21');
  });

  it('assigns the first turn of a rotation and advances the cursor', async () => {
    const { deps } = harness();
    const { household, owner, members } = await seedHousehold(harness(), { extraMembers: 2 });
    const rotation = [owner.member.id, ...members.map((entry) => entry.member.id)];
    const caller = callerFor(deps, owner.user.id);

    const view = await caller.chores.create({
      householdId: household.id,
      ...PLANTS,
      recurrence: { kind: 'interval', everyDays: 1 },
      assignment: { mode: 'rotate', memberIds: rotation, period: 'occurrence' },
    });

    expect(view.openTask?.assigneeId).toBe(owner.member.id);
    expect(view.chore.rotationCursor).toBe(1);
    expect(view.chore.rotationAnchor).toBe('2026-09-19');
  });

  it('refuses an assignment naming someone who is not an active member', async () => {
    const { deps, db } = harness();
    const { household, owner } = await seedHousehold(harness());
    const stranger = await makeUser(db);
    const caller = callerFor(deps, owner.user.id);

    await expectTrpcFailure(
      caller.chores.create({
        householdId: household.id,
        ...PLANTS,
        assignment: { mode: 'fixed', memberId: stranger.id },
      }),
      'BAD_REQUEST',
      'invalid_assignment',
    );
  });
});

describe('chores.update', () => {
  it('deletes the open task when the recurrence is removed', async () => {
    const { deps } = harness();
    const { household, owner } = await seedHousehold(harness());
    const caller = callerFor(deps, owner.user.id);
    const created = await caller.chores.create({
      householdId: household.id,
      ...PLANTS,
      recurrence: { kind: 'interval', everyDays: 3 },
    });

    const updated = await caller.chores.update({
      householdId: household.id,
      choreId: created.chore.id,
      ...PLANTS,
      recurrence: null,
    });

    expect(updated.openTask).toBeNull();
    const tasks = await caller.tasks.list({ householdId: household.id });
    expect([...tasks.overdue, ...tasks.today, ...tasks.upcoming]).toHaveLength(0);
  });

  it('replaces the open task when the recurrence changes', async () => {
    const { deps } = harness();
    const { household, owner } = await seedHousehold(harness());
    const caller = callerFor(deps, owner.user.id);
    const created = await caller.chores.create({
      householdId: household.id,
      ...PLANTS,
      recurrence: { kind: 'interval', everyDays: 3 },
    });

    const updated = await caller.chores.update({
      householdId: household.id,
      choreId: created.chore.id,
      ...PLANTS,
      recurrence: { kind: 'weekly', weekdays: [1] },
    });

    expect(updated.openTask?.dueOn).toBe('2026-09-21');
    expect(updated.openTask?.id).not.toBe(created.openTask?.id);
    const tasks = await caller.tasks.list({ householdId: household.id });
    expect([...tasks.overdue, ...tasks.today, ...tasks.upcoming]).toHaveLength(1);
  });

  // Rewriting the calendar is not somebody's turn being taken: the task comes
  // back on a new date, but with the same owner and the rotation where it was.
  it('keeps the same member when only the recurrence changes', async () => {
    const { deps } = harness();
    const { household, owner, members } = await seedHousehold(harness(), { extraMembers: 1 });
    const other = members[0];
    if (other === undefined) throw new Error('expected an extra member');
    const rotation = [owner.member.id, other.member.id];
    const caller = callerFor(deps, owner.user.id);
    const created = await caller.chores.create({
      householdId: household.id,
      ...PLANTS,
      recurrence: { kind: 'interval', everyDays: 3 },
      assignment: { mode: 'rotate', memberIds: rotation, period: 'occurrence' },
    });
    expect(created.openTask?.assigneeId).toBe(owner.member.id);

    const updated = await caller.chores.update({
      householdId: household.id,
      choreId: created.chore.id,
      ...PLANTS,
      recurrence: { kind: 'interval', everyDays: 5 },
      assignment: { mode: 'rotate', memberIds: rotation, period: 'occurrence' },
    });

    expect(updated.openTask?.assigneeId).toBe(owner.member.id);
    // And the turn that was not taken is still ahead of the other member.
    const logged = await caller.tracking.log({ choreId: created.chore.id, source: 'app' });
    expect(logged.nextTask?.assigneeId).toBe(other.member.id);
  });

  it('re-resolves the assignee on the same due date when only the assignment changes', async () => {
    const { deps } = harness();
    const { household, owner, members } = await seedHousehold(harness(), { extraMembers: 1 });
    const other = members[0];
    if (other === undefined) throw new Error('expected an extra member');
    const caller = callerFor(deps, owner.user.id);
    const created = await caller.chores.create({
      householdId: household.id,
      ...PLANTS,
      recurrence: { kind: 'interval', everyDays: 3 },
    });

    const updated = await caller.chores.update({
      householdId: household.id,
      choreId: created.chore.id,
      ...PLANTS,
      recurrence: { kind: 'interval', everyDays: 3 },
      assignment: { mode: 'fixed', memberId: other.member.id },
    });

    expect(updated.openTask?.dueOn).toBe(created.openTask?.dueOn);
    expect(updated.openTask?.assigneeId).toBe(other.member.id);
  });

  it('materializes a task when a recurrence is added to a one-off chore', async () => {
    const { deps } = harness();
    const { household, owner } = await seedHousehold(harness());
    const caller = callerFor(deps, owner.user.id);
    const created = await caller.chores.create({ householdId: household.id, ...PLANTS });

    const updated = await caller.chores.update({
      householdId: household.id,
      choreId: created.chore.id,
      ...PLANTS,
      recurrence: { kind: 'monthly', dayOfMonth: 1 },
    });

    expect(updated.openTask?.dueOn).toBe('2026-10-01');
  });
});

describe('chores.archive and chores.setFavorite', () => {
  it('archives the chore and drops its open task', async () => {
    const { deps } = harness();
    const { household, owner } = await seedHousehold(harness());
    const caller = callerFor(deps, owner.user.id);
    const created = await caller.chores.create({
      householdId: household.id,
      ...PLANTS,
      recurrence: { kind: 'interval', everyDays: 3 },
    });

    const archived = await caller.chores.archive({
      householdId: household.id,
      choreId: created.chore.id,
    });

    expect(archived.chore.archivedAt).toBeInstanceOf(Date);
    expect(archived.openTask).toBeNull();
    expect(await caller.chores.list({ householdId: household.id })).toEqual([]);
  });

  it('lists an archived chore under listArchived, newest retirement first', async () => {
    const { deps, clock } = harness();
    const { household, owner } = await seedHousehold(harness());
    const caller = callerFor(deps, owner.user.id);
    const first = await caller.chores.create({ householdId: household.id, ...PLANTS });
    const second = await caller.chores.create({
      householdId: household.id,
      ...PLANTS,
      name: 'Sweep',
      iconKey: 'broom',
      area: 'cleaning',
    });

    await caller.chores.archive({ householdId: household.id, choreId: first.chore.id });
    clock.set('2026-09-20T10:00:00.000Z');
    await caller.chores.archive({ householdId: household.id, choreId: second.chore.id });

    const archived = await caller.chores.listArchived({ householdId: household.id });

    expect(archived.map((entry) => entry.chore.id)).toEqual([second.chore.id, first.chore.id]);
    expect(archived.every((entry) => entry.openTask === null)).toBe(true);
    expect(await caller.chores.list({ householdId: household.id })).toEqual([]);
  });

  it('never lists another household archived chores', async () => {
    const { deps } = harness();
    const mine = await seedHousehold(harness());
    const theirs = await seedHousehold(harness(), { name: 'Other' });
    const theirCaller = callerFor(deps, theirs.owner.user.id);
    const created = await theirCaller.chores.create({
      householdId: theirs.household.id,
      ...PLANTS,
    });
    await theirCaller.chores.archive({
      householdId: theirs.household.id,
      choreId: created.chore.id,
    });

    const caller = callerFor(deps, mine.owner.user.id);
    expect(await caller.chores.listArchived({ householdId: mine.household.id })).toEqual([]);
  });

  it('unarchives a repeating chore and gives it a fresh open task', async () => {
    const { deps, clock } = harness();
    const { household, owner } = await seedHousehold(harness());
    const caller = callerFor(deps, owner.user.id);
    const created = await caller.chores.create({
      householdId: household.id,
      ...PLANTS,
      recurrence: { kind: 'interval', everyDays: 3 },
    });
    await caller.chores.archive({ householdId: household.id, choreId: created.chore.id });
    clock.set('2026-09-25T10:00:00.000Z');

    const restored = await caller.chores.unarchive({
      householdId: household.id,
      choreId: created.chore.id,
    });

    expect(restored.chore.archivedAt).toBeNull();
    // Due from the day it came back, not from the day it was retired.
    expect(restored.openTask).toMatchObject({ dueOn: '2026-09-25', status: 'open' });
    expect(await caller.chores.listArchived({ householdId: household.id })).toEqual([]);
    expect(
      (await caller.chores.list({ householdId: household.id })).map((entry) => entry.chore.id),
    ).toEqual([created.chore.id]);
  });

  it('unarchives a one-off chore without inventing a task', async () => {
    const { deps } = harness();
    const { household, owner } = await seedHousehold(harness());
    const caller = callerFor(deps, owner.user.id);
    const created = await caller.chores.create({ householdId: household.id, ...PLANTS });
    await caller.chores.archive({ householdId: household.id, choreId: created.chore.id });

    const restored = await caller.chores.unarchive({
      householdId: household.id,
      choreId: created.chore.id,
    });

    expect(restored.chore.archivedAt).toBeNull();
    expect(restored.openTask).toBeNull();
  });

  it('leaves an active chore alone when it is unarchived twice', async () => {
    const { deps } = harness();
    const { household, owner } = await seedHousehold(harness());
    const caller = callerFor(deps, owner.user.id);
    const created = await caller.chores.create({
      householdId: household.id,
      ...PLANTS,
      recurrence: { kind: 'interval', everyDays: 3 },
    });
    await caller.chores.archive({ householdId: household.id, choreId: created.chore.id });

    const first = await caller.chores.unarchive({
      householdId: household.id,
      choreId: created.chore.id,
    });
    const second = await caller.chores.unarchive({
      householdId: household.id,
      choreId: created.chore.id,
    });

    // Idempotent: the task it already has is the task it keeps.
    expect(second.openTask?.id).toBe(first.openTask?.id);
    const tasks = await caller.tasks.list({ householdId: household.id });
    expect(tasks.overdue.length + tasks.today.length + tasks.upcoming.length).toBe(1);
  });

  it('refuses to unarchive a chore from another household', async () => {
    const { deps } = harness();
    const mine = await seedHousehold(harness());
    const theirs = await seedHousehold(harness(), { name: 'Other' });
    const theirCaller = callerFor(deps, theirs.owner.user.id);
    const created = await theirCaller.chores.create({
      householdId: theirs.household.id,
      ...PLANTS,
    });
    await theirCaller.chores.archive({
      householdId: theirs.household.id,
      choreId: created.chore.id,
    });

    const caller = callerFor(deps, mine.owner.user.id);
    await expectTrpcFailure(
      caller.chores.unarchive({ householdId: mine.household.id, choreId: created.chore.id }),
      'NOT_FOUND',
      'chore_not_found',
    );
  });

  it('marks a chore as favorite and lists favorites first', async () => {
    const { deps } = harness();
    const { household, owner } = await seedHousehold(harness());
    const caller = callerFor(deps, owner.user.id);
    const first = await caller.chores.create({ householdId: household.id, ...PLANTS });
    const second = await caller.chores.create({
      householdId: household.id,
      ...PLANTS,
      name: 'Sweep',
      iconKey: 'broom',
      area: 'cleaning',
    });

    await caller.chores.setFavorite({
      householdId: household.id,
      choreId: second.chore.id,
      isFavorite: true,
    });
    const list = await caller.chores.list({ householdId: household.id });

    expect(list.map((entry) => entry.chore.id)).toEqual([second.chore.id, first.chore.id]);
    expect(list[0]?.chore.isFavorite).toBe(true);
  });
});

describe('chores.list and chores.get', () => {
  it('reports the open task and who logged the chore last', async () => {
    const { deps } = harness();
    const { household, owner } = await seedHousehold(harness());
    const caller = callerFor(deps, owner.user.id);
    const created = await caller.chores.create({
      householdId: household.id,
      ...PLANTS,
      recurrence: { kind: 'interval', everyDays: 3 },
    });
    await caller.tracking.log({ choreId: created.chore.id, source: 'app' });

    const [entry] = await caller.chores.list({ householdId: household.id });

    expect(entry?.lastLog).toMatchObject({ memberId: owner.member.id });
    expect(entry?.lastLog?.doneAt).toBeInstanceOf(Date);
    // The completed task was replaced by its successor, three days out.
    expect(entry?.openTask?.dueOn).toBe('2026-09-22');
  });

  it('never reveals a chore belonging to another household', async () => {
    const { deps } = harness();
    const mine = await seedHousehold(harness());
    const theirs = await seedHousehold(harness(), { name: 'Other' });
    const caller = callerFor(deps, mine.owner.user.id);
    const theirCaller = callerFor(deps, theirs.owner.user.id);
    const created = await theirCaller.chores.create({
      householdId: theirs.household.id,
      ...PLANTS,
    });

    await expectTrpcFailure(
      caller.chores.get({ householdId: mine.household.id, choreId: created.chore.id }),
      'NOT_FOUND',
      'chore_not_found',
    );
  });
});
