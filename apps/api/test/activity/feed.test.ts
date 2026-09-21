import type { ChoreInput } from '@hofy/domain';
import { describe, expect, it } from 'vitest';
import { seedHousehold } from '../households/fixtures.js';
import { callerFor, expectTrpcFailure } from '../support/caller.js';
import { makeUser } from '../support/factories.js';
import { useHarness } from '../support/harness.js';

const harness = useHarness();

const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;

const DISHES = {
  name: 'Wash the dishes',
  iconKey: 'dishes',
  area: 'kitchen',
  points: 10,
  recurrence: null,
  assignment: { mode: 'anyone' },
  reminderTime: null,
} satisfies ChoreInput;

const ERRAND = { ...DISHES, name: 'Big shop', points: 20 } satisfies ChoreInput;

describe('activity.feed', () => {
  it('lists logs newest first with the chore, the member and the points', async () => {
    const { deps, clock } = harness();
    const { household, owner, members } = await seedHousehold(harness(), { extraMembers: 1 });
    const other = members[0];
    if (other === undefined) throw new Error('expected another member');
    const caller = callerFor(deps, owner.user.id);
    const dishes = await caller.chores.create({ householdId: household.id, ...DISHES });
    const errand = await caller.chores.create({ householdId: household.id, ...ERRAND });
    await caller.tracking.log({ choreId: dishes.chore.id, source: 'app' });
    clock.advance(MINUTE_MS);
    await callerFor(deps, other.user.id).tracking.log({ choreId: errand.chore.id, source: 'qr' });

    const page = await caller.activity.feed({ householdId: household.id });

    expect(page.nextCursor).toBeNull();
    expect(page.items).toMatchObject([
      {
        kind: 'log',
        chore: { id: errand.chore.id, name: 'Big shop' },
        member: { id: other.member.id, name: 'Member 1' },
        points: 20,
        passBonus: 0,
        source: 'qr',
        reactions: [],
        canUndo: false,
      },
      {
        kind: 'log',
        chore: { id: dishes.chore.id, name: 'Wash the dishes' },
        member: { id: owner.member.id, name: 'Owner' },
        points: 10,
        source: 'app',
        canUndo: true,
      },
    ]);
  });

  it('hides an undone log from everybody', async () => {
    const { deps } = harness();
    const { household, owner } = await seedHousehold(harness());
    const caller = callerFor(deps, owner.user.id);
    const chore = await caller.chores.create({ householdId: household.id, ...DISHES });
    const logged = await caller.tracking.log({ choreId: chore.chore.id, source: 'app' });

    await caller.tracking.undo({ logId: logged.log.id });

    const page = await caller.activity.feed({ householdId: household.id });
    expect(page.items).toEqual([]);
  });

  it('shows each member their own undo window and nobody else’s', async () => {
    const { deps, clock } = harness();
    const { household, owner, members } = await seedHousehold(harness(), { extraMembers: 1 });
    const other = members[0];
    if (other === undefined) throw new Error('expected another member');
    const caller = callerFor(deps, owner.user.id);
    const chore = await caller.chores.create({ householdId: household.id, ...DISHES });
    await caller.tracking.log({ choreId: chore.chore.id, source: 'app' });

    const asOwner = await caller.activity.feed({ householdId: household.id });
    const asOther = await callerFor(deps, other.user.id).activity.feed({
      householdId: household.id,
    });
    expect(asOwner.items[0]).toMatchObject({ canUndo: true });
    expect(asOther.items[0]).toMatchObject({ canUndo: false });

    // The window closes a day later, for its owner too.
    clock.advance(25 * HOUR_MS);
    const later = await caller.activity.feed({ householdId: household.id });
    expect(later.items[0]).toMatchObject({ canUndo: false });
  });

  it('carries the reactions of each log', async () => {
    const { deps } = harness();
    const { household, owner, members } = await seedHousehold(harness(), { extraMembers: 1 });
    const other = members[0];
    if (other === undefined) throw new Error('expected another member');
    const caller = callerFor(deps, owner.user.id);
    const chore = await caller.chores.create({ householdId: household.id, ...DISHES });
    const logged = await caller.tracking.log({ choreId: chore.chore.id, source: 'app' });
    await callerFor(deps, other.user.id).activity.react({ logId: logged.log.id, emoji: '🌿' });

    const page = await caller.activity.feed({ householdId: household.id });

    expect(page.items[0]).toMatchObject({
      reactions: [{ emoji: '🌿', memberId: other.member.id }],
    });
  });

  it('includes a pass, naming who handed it to whom and what it cost', async () => {
    const { deps, clock } = harness();
    const { household, owner, members } = await seedHousehold(harness(), { extraMembers: 1 });
    const other = members[0];
    if (other === undefined) throw new Error('expected another member');
    const caller = callerFor(deps, owner.user.id);
    // The owner earns enough to pay for one pass of a 10 point chore.
    const errand = await caller.chores.create({ householdId: household.id, ...ERRAND });
    await caller.tracking.log({ choreId: errand.chore.id, source: 'app' });
    clock.advance(MINUTE_MS);
    const sweep = await caller.chores.create({
      householdId: household.id,
      ...DISHES,
      name: 'Sweep',
      recurrence: { kind: 'interval', everyDays: 1 },
      assignment: {
        mode: 'rotate',
        memberIds: [owner.member.id, other.member.id],
        period: 'occurrence',
      },
    });

    await caller.tasks.pass({ taskId: sweep.openTask?.id ?? '' });

    const page = await caller.activity.feed({ householdId: household.id });
    expect(page.items[0]).toMatchObject({
      kind: 'pass',
      chore: { id: sweep.chore.id, name: 'Sweep' },
      member: { id: owner.member.id },
      to: { id: other.member.id },
      cost: 20,
      taskId: sweep.openTask?.id,
    });
  });

  it('pages stably through logs and passes with the cursor', async () => {
    const { deps, clock } = harness();
    const { household, owner } = await seedHousehold(harness());
    const caller = callerFor(deps, owner.user.id);
    const chore = await caller.chores.create({ householdId: household.id, ...DISHES });
    for (let index = 0; index < 5; index += 1) {
      await caller.tracking.log({ choreId: chore.chore.id, source: 'app' });
      clock.advance(2 * MINUTE_MS);
    }

    const firstPage = await caller.activity.feed({ householdId: household.id, limit: 2 });
    const secondPage = await caller.activity.feed({
      householdId: household.id,
      limit: 2,
      cursor: firstPage.nextCursor,
    });
    const thirdPage = await caller.activity.feed({
      householdId: household.id,
      limit: 2,
      cursor: secondPage.nextCursor,
    });

    const ids = [...firstPage.items, ...secondPage.items, ...thirdPage.items].map((it) => it.id);
    expect(ids).toHaveLength(5);
    expect(new Set(ids).size).toBe(5);
    expect(thirdPage.nextCursor).toBeNull();
    // Newest first, all the way through.
    const times = [...firstPage.items, ...secondPage.items, ...thirdPage.items].map((it) =>
      it.occurredAt.getTime(),
    );
    expect(times).toEqual([...times].sort((a, b) => b - a));
  });

  it('never leaks another household’s activity', async () => {
    const { deps, db } = harness();
    const { household } = await seedHousehold(harness());
    const stranger = await makeUser(db);

    await expectTrpcFailure(
      callerFor(deps, stranger.id).activity.feed({ householdId: household.id }),
      'FORBIDDEN',
      'not_a_member',
    );
  });
});
