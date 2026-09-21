import type { ChoreInput } from '@hofy/domain';
import { describe, expect, it } from 'vitest';
import { seedHousehold } from '../households/fixtures.js';
import { callerFor } from '../support/caller.js';
import { useHarness } from '../support/harness.js';

const harness = useHarness();

const MINUTE_MS = 60 * 1000;

const DISHES = {
  name: 'Wash the dishes',
  iconKey: 'dishes',
  area: 'kitchen',
  points: 10,
  recurrence: null,
  assignment: { mode: 'anyone' },
  reminderTime: null,
} satisfies ChoreInput;

describe('points.balances', () => {
  it('lists every active member, including the ones who have done nothing yet', async () => {
    const { deps } = harness();
    const { household, owner, members } = await seedHousehold(harness(), { extraMembers: 1 });
    const other = members[0];
    if (other === undefined) throw new Error('expected another member');
    const caller = callerFor(deps, owner.user.id);
    const chore = await caller.chores.create({ householdId: household.id, ...DISHES });
    await caller.tracking.log({ choreId: chore.chore.id, source: 'app' });

    const balances = await callerFor(deps, other.user.id).points.balances({
      householdId: household.id,
    });

    expect(balances).toMatchObject([
      { memberId: owner.member.id, name: 'Owner', points: 10 },
      { memberId: other.member.id, name: 'Member 1', points: 0 },
    ]);
  });

  it('drops a member who left the household', async () => {
    const { deps } = harness();
    const { household, owner, members } = await seedHousehold(harness(), { extraMembers: 1 });
    const other = members[0];
    if (other === undefined) throw new Error('expected another member');
    await callerFor(deps, other.user.id).households.leave({ householdId: household.id });

    const balances = await callerFor(deps, owner.user.id).points.balances({
      householdId: household.id,
    });

    expect(balances.map((entry) => entry.memberId)).toEqual([owner.member.id]);
  });
});

describe('points.ledger', () => {
  it('reads the caller’s own entries newest first, naming the chore', async () => {
    const { deps, clock } = harness();
    const { household, owner, members } = await seedHousehold(harness(), { extraMembers: 1 });
    const other = members[0];
    if (other === undefined) throw new Error('expected another member');
    const caller = callerFor(deps, owner.user.id);
    const dishes = await caller.chores.create({ householdId: household.id, ...DISHES });
    const plants = await caller.chores.create({
      householdId: household.id,
      ...DISHES,
      name: 'Water the plants',
      iconKey: 'watering-can',
      area: 'outdoor',
      points: 5,
    });
    await caller.tracking.log({ choreId: dishes.chore.id, source: 'app' });
    clock.advance(MINUTE_MS);
    await caller.tracking.log({ choreId: plants.chore.id, source: 'app' });
    // Somebody else's points must not show up in this ledger.
    await callerFor(deps, other.user.id).tracking.log({ choreId: dishes.chore.id, source: 'app' });

    const page = await caller.points.ledger({ householdId: household.id });

    expect(page.nextCursor).toBeNull();
    expect(page.entries).toMatchObject([
      {
        delta: 5,
        reason: 'chore_log',
        choreName: 'Water the plants',
        choreIconKey: 'watering-can',
      },
      { delta: 10, reason: 'chore_log', choreName: 'Wash the dishes', choreIconKey: 'dishes' },
    ]);
  });

  it('walks the ledger a page at a time', async () => {
    const { deps, clock } = harness();
    const { household, owner } = await seedHousehold(harness());
    const caller = callerFor(deps, owner.user.id);
    const chore = await caller.chores.create({ householdId: household.id, ...DISHES });
    for (let round = 0; round < 3; round += 1) {
      await caller.tracking.log({ choreId: chore.chore.id, source: 'app' });
      clock.advance(2 * MINUTE_MS);
    }

    const first = await caller.points.ledger({ householdId: household.id, limit: 2 });
    const second = await caller.points.ledger({
      householdId: household.id,
      limit: 2,
      cursor: first.nextCursor,
    });

    expect(first.entries).toHaveLength(2);
    expect(first.nextCursor).not.toBeNull();
    expect(second.entries).toHaveLength(1);
    expect(second.nextCursor).toBeNull();
    const ids = [...first.entries, ...second.entries].map((entry) => entry.id);
    expect(new Set(ids).size).toBe(3);
  });

  it('names the chore behind a spent pass too', async () => {
    const { deps } = harness();
    const { household, owner, members } = await seedHousehold(harness(), { extraMembers: 1 });
    const caller = callerFor(deps, owner.user.id);
    const errand = await caller.chores.create({
      householdId: household.id,
      ...DISHES,
      name: 'Big shop',
      points: 50,
    });
    await caller.tracking.log({ choreId: errand.chore.id, source: 'app' });
    const chore = await caller.chores.create({
      householdId: household.id,
      ...DISHES,
      recurrence: { kind: 'interval', everyDays: 1 },
      assignment: {
        mode: 'rotate',
        memberIds: [owner.member.id, members[0]?.member.id ?? ''],
        period: 'occurrence',
      },
    });
    await caller.tasks.pass({ taskId: chore.openTask?.id ?? '' });

    const page = await caller.points.ledger({ householdId: household.id });

    expect(page.entries[0]).toMatchObject({
      delta: -20,
      reason: 'pass_spent',
      choreName: 'Wash the dishes',
      choreIconKey: 'dishes',
    });
  });

  it('shows an undo as its own reversing entry', async () => {
    const { deps } = harness();
    const { household, owner } = await seedHousehold(harness());
    const caller = callerFor(deps, owner.user.id);
    const chore = await caller.chores.create({ householdId: household.id, ...DISHES });
    const logged = await caller.tracking.log({ choreId: chore.chore.id, source: 'app' });
    await caller.tracking.undo({ logId: logged.log.id });

    const page = await caller.points.ledger({ householdId: household.id });

    expect(page.entries.map((entry) => ({ delta: entry.delta, reason: entry.reason }))).toEqual([
      { delta: -10, reason: 'undo' },
      { delta: 10, reason: 'chore_log' },
    ]);
  });
});
