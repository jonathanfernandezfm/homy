import type { ChoreInput } from '@homy/domain';
import { describe, expect, it } from 'vitest';
import type { AppDeps } from '../../src/platform/deps.js';
import { createCaller } from '../../src/router.js';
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

/**
 * Opens `realtime.events` the way the HTTP adapter does: with an abort signal
 * that fires when the connection goes away.
 */
async function subscribe(deps: AppDeps, userId: string | null, householdId: string) {
  const abort = new AbortController();
  const caller = createCaller({ deps, userId, clientIp: null }, { signal: abort.signal });
  const stream = await caller.realtime.events({ householdId });
  const iterator = stream[Symbol.asyncIterator]();
  // Reading is what registers the listener, so start before anything happens.
  const next = iterator.next();
  return { abort, iterator, next };
}

async function makeChore(deps: AppDeps, userId: string, householdId: string) {
  const view = await callerFor(deps, userId).chores.create({ householdId, ...DISHES });
  return view.chore.id;
}

describe('realtime.events', () => {
  it("streams what to refetch when another member changes the caller's household", async () => {
    const { deps } = harness();
    const { household, owner, members } = await seedHousehold(harness(), { extraMembers: 1 });
    const choreId = await makeChore(deps, owner.user.id, household.id);
    const watcher = members[0];
    if (watcher === undefined) throw new Error('seeded without members');
    const stream = await subscribe(deps, watcher.user.id, household.id);

    await callerFor(deps, owner.user.id).tracking.log({ choreId, source: 'app' });

    expect(await stream.next).toEqual({
      done: false,
      value: {
        householdId: household.id,
        scopes: ['chores', 'tasks', 'points', 'members', 'activity', 'stats'],
      },
    });
    stream.abort.abort();
  });

  it("never streams another household's changes", async () => {
    const { deps } = harness();
    const home = await seedHousehold(harness(), { name: 'Home' });
    const cabin = await seedHousehold(harness(), { name: 'Cabin' });
    const cabinChore = await makeChore(deps, cabin.owner.user.id, cabin.household.id);
    const homeChore = await makeChore(deps, home.owner.user.id, home.household.id);
    const stream = await subscribe(deps, home.owner.user.id, home.household.id);

    await callerFor(deps, cabin.owner.user.id).tracking.log({
      choreId: cabinChore,
      source: 'app',
    });
    await callerFor(deps, home.owner.user.id).tracking.log({ choreId: homeChore, source: 'app' });

    expect((await stream.next).value).toMatchObject({ householdId: home.household.id });
    stream.abort.abort();
  });

  it('refuses a caller who is not a member of the household', async () => {
    const { deps, db } = harness();
    const { household } = await seedHousehold(harness());
    const stranger = await makeUser(db, { name: 'Stranger' });
    const caller = createCaller({ deps, userId: stranger.id, clientIp: null });

    await expectTrpcFailure(
      caller.realtime.events({ householdId: household.id }),
      'FORBIDDEN',
      'not_a_member',
    );
  });

  it('refuses a member who has left the household', async () => {
    const { deps, clock } = harness();
    const { household, members } = await seedHousehold(harness(), { extraMembers: 1 });
    const leaver = members[0];
    if (leaver === undefined) throw new Error('seeded without members');
    await deps.repos.members.markLeft(leaver.member.id, clock.now());
    const caller = createCaller({ deps, userId: leaver.user.id, clientIp: null });

    await expectTrpcFailure(
      caller.realtime.events({ householdId: household.id }),
      'FORBIDDEN',
      'not_a_member',
    );
  });

  it('refuses an anonymous caller', async () => {
    const { deps } = harness();
    const { household } = await seedHousehold(harness());
    const caller = createCaller({ deps, userId: null, clientIp: null });

    await expectTrpcFailure(
      caller.realtime.events({ householdId: household.id }),
      'UNAUTHORIZED',
      'not_authenticated',
    );
  });

  it('ends the stream once the membership change it hears about is its own', async () => {
    const { deps, clock } = harness();
    const { household, owner, members } = await seedHousehold(harness(), { extraMembers: 1 });
    const choreId = await makeChore(deps, owner.user.id, household.id);
    const leaver = members[0];
    if (leaver === undefined) throw new Error('seeded without members');
    const stream = await subscribe(deps, leaver.user.id, household.id);

    // Gone behind the stream's back; the next change that touches members is
    // when the stream finds out, and it must not deliver that change.
    await deps.repos.members.markLeft(leaver.member.id, clock.now());
    await callerFor(deps, owner.user.id).tracking.log({ choreId, source: 'app' });

    expect(await stream.next).toEqual({ done: true, value: undefined });
    expect(deps.realtime.listeners(household.id)).toBe(0);
  });

  it('ends the stream of a member the owner removes', async () => {
    const { deps } = harness();
    const { household, owner, members } = await seedHousehold(harness(), { extraMembers: 1 });
    const removed = members[0];
    if (removed === undefined) throw new Error('seeded without members');
    const stream = await subscribe(deps, removed.user.id, household.id);

    await callerFor(deps, owner.user.id).households.removeMember({
      householdId: household.id,
      memberId: removed.member.id,
    });

    expect(await stream.next).toEqual({ done: true, value: undefined });
  });

  it('streams a chore edit to the rest of the household', async () => {
    const { deps } = harness();
    const { household, owner, members } = await seedHousehold(harness(), { extraMembers: 1 });
    const watcher = members[0];
    if (watcher === undefined) throw new Error('seeded without members');
    const stream = await subscribe(deps, watcher.user.id, household.id);

    await makeChore(deps, owner.user.id, household.id);

    expect((await stream.next).value).toEqual({
      householdId: household.id,
      scopes: ['chores', 'tasks', 'points', 'activity', 'stats'],
    });
    stream.abort.abort();
  });

  it('lets go of the hub when the connection goes away', async () => {
    const { deps } = harness();
    const { household, owner } = await seedHousehold(harness());
    const stream = await subscribe(deps, owner.user.id, household.id);
    expect(deps.realtime.listeners(household.id)).toBe(1);

    stream.abort.abort();

    expect(await stream.next).toEqual({ done: true, value: undefined });
    expect(deps.realtime.listeners(household.id)).toBe(0);
  });
});
