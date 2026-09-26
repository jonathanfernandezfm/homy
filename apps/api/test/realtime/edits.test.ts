import type { ChoreInput } from '@homy/domain';
import { describe, expect, it } from 'vitest';
import { seedHousehold } from '../households/fixtures.js';
import { callerFor } from '../support/caller.js';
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

/** The edits announced since the last call, so each test sees only its own. */
function editsSince(seen: { count: number }) {
  const edits = harness().events.ofType('household_edited');
  const fresh = edits.slice(seen.count);
  seen.count = edits.length;
  return fresh.map(({ householdId, subject }) => ({ householdId, subject }));
}

async function seedWithChore() {
  const seeded = await seedHousehold(harness(), { extraMembers: 1 });
  const caller = callerFor(harness().deps, seeded.owner.user.id);
  const view = await caller.chores.create({ householdId: seeded.household.id, ...DISHES });
  return { ...seeded, caller, choreId: view.chore.id };
}

describe('chore edits', () => {
  it('announces a new chore', async () => {
    const { household, owner } = await seedHousehold(harness());

    await callerFor(harness().deps, owner.user.id).chores.create({
      householdId: household.id,
      ...DISHES,
    });

    expect(editsSince({ count: 0 })).toEqual([{ householdId: household.id, subject: 'chore' }]);
  });

  it('announces an update, an archive, an unarchive and a favorite', async () => {
    const { household, caller, choreId } = await seedWithChore();
    const seen = { count: 0 };
    editsSince(seen);
    const ref = { householdId: household.id, choreId };

    await caller.chores.update({ ...ref, ...DISHES, name: 'Dry the dishes' });
    await caller.chores.archive(ref);
    await caller.chores.unarchive(ref);
    await caller.chores.setFavorite({ ...ref, isFavorite: true });

    const chore = { householdId: household.id, subject: 'chore' };
    expect(editsSince(seen)).toEqual([chore, chore, chore, chore]);
  });

  it('announces nothing when the edit is refused', async () => {
    const { household, owner } = await seedHousehold(harness());
    const stranger = await makeUser(harness().db, { name: 'Stranger' });
    const seen = { count: 0 };

    await callerFor(harness().deps, stranger.id)
      .chores.create({ householdId: household.id, ...DISHES })
      .catch(() => null);
    await callerFor(harness().deps, owner.user.id)
      .chores.archive({ householdId: household.id, choreId: 'no-such-chore' })
      .catch(() => null);

    expect(editsSince(seen)).toEqual([]);
  });

  it('lights up no phone', async () => {
    const { household, caller, choreId, members } = await seedWithChore();
    for (const member of members) {
      await callerFor(harness().deps, member.user.id).me.registerPushToken({
        token: `device-${member.user.id}`,
        platform: 'android',
      });
    }

    await caller.chores.update({ householdId: household.id, choreId, ...DISHES, points: 20 });

    expect(harness().push.sent).toEqual([]);
  });
});

describe('household edits', () => {
  it('announces new settings and a new invite code', async () => {
    const { household, owner } = await seedHousehold(harness());
    const caller = callerFor(harness().deps, owner.user.id);

    await caller.households.update({ householdId: household.id, patch: { name: 'Casa Azul' } });
    await caller.households.regenerateInvite({ householdId: household.id });

    expect(editsSince({ count: 0 })).toEqual([
      { householdId: household.id, subject: 'settings' },
      { householdId: household.id, subject: 'invite_code' },
    ]);
  });

  it('announces nothing for a household nobody else can be watching yet', async () => {
    const owner = await makeUser(harness().db, { name: 'Founder' });

    await callerFor(harness().deps, owner.id).households.create({
      name: 'Casa Nueva',
      timezone: 'Europe/Madrid',
      catalogKeys: ['wash-dishes'],
    });

    expect(editsSince({ count: 0 })).toEqual([]);
  });
});

describe('membership changes', () => {
  it('announces a join, but not a second tap on the same invite', async () => {
    const { household } = await seedHousehold(harness(), { inviteCode: 'ABC23456' });
    const newcomer = await makeUser(harness().db, { name: 'Lin' });
    const caller = callerFor(harness().deps, newcomer.id);

    await caller.households.join({ code: 'ABC23456' });
    await caller.households.join({ code: 'ABC23456' });

    expect(editsSince({ count: 0 })).toEqual([
      { householdId: household.id, subject: 'membership' },
    ]);
  });

  it('announces a member leaving and a member being removed', async () => {
    const { household, owner, members } = await seedHousehold(harness(), { extraMembers: 2 });
    const [leaver, removed] = members;
    if (leaver === undefined || removed === undefined) throw new Error('seeded too few members');

    await callerFor(harness().deps, leaver.user.id).households.leave({
      householdId: household.id,
    });
    await callerFor(harness().deps, owner.user.id).households.removeMember({
      householdId: household.id,
      memberId: removed.member.id,
    });

    const membership = { householdId: household.id, subject: 'membership' };
    expect(editsSince({ count: 0 })).toEqual([membership, membership]);
  });
});

describe('profile edits', () => {
  it('announces a new name or colour to every household the user is still in', async () => {
    const { deps, clock } = harness();
    const home = await seedHousehold(harness(), { name: 'Home' });
    const cabin = await seedHousehold(harness(), { name: 'Cabin' });
    const old = await seedHousehold(harness(), { name: 'Old flat' });
    const user = home.owner.user;
    await deps.repos.members.insert({
      id: deps.ids.next(),
      householdId: cabin.household.id,
      userId: user.id,
      role: 'member',
      joinedAt: clock.now(),
    });
    const left = await deps.repos.members.insert({
      id: deps.ids.next(),
      householdId: old.household.id,
      userId: user.id,
      role: 'member',
      joinedAt: clock.now(),
    });
    await deps.repos.members.markLeft(left.id, clock.now());
    const seen = { count: 0 };

    await callerFor(deps, user.id).me.update({ name: 'Ada', avatarColor: '#3A7B7E' });

    expect(editsSince(seen)).toEqual([
      { householdId: home.household.id, subject: 'member_profile' },
      { householdId: cabin.household.id, subject: 'member_profile' },
    ]);
  });

  it('keeps a language change to the user alone', async () => {
    const { owner } = await seedHousehold(harness());

    await callerFor(harness().deps, owner.user.id).me.update({ locale: 'es' });

    expect(editsSince({ count: 0 })).toEqual([]);
  });
});

describe('reaction changes', () => {
  it('announces a changed or withdrawn reaction, which reaction_added does not cover', async () => {
    const { household, caller, choreId, members } = await seedWithChore();
    const reactor = members[0];
    if (reactor === undefined) throw new Error('seeded without members');
    const { log } = await caller.tracking.log({ choreId, source: 'app' });
    const reactions = callerFor(harness().deps, reactor.user.id).activity;
    const seen = { count: 0 };
    editsSince(seen);

    await reactions.react({ logId: log.id, emoji: '💚' });
    expect(editsSince(seen)).toEqual([]);
    expect(harness().events.ofType('reaction_added')).toHaveLength(1);

    await reactions.react({ logId: log.id, emoji: '✨' });
    await reactions.react({ logId: log.id, emoji: null });
    // Withdrawing a reaction that is already gone changes nothing.
    await reactions.react({ logId: log.id, emoji: null });

    const reaction = { householdId: household.id, subject: 'reaction' };
    expect(editsSince(seen)).toEqual([reaction, reaction]);
  });
});
