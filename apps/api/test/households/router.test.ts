import { TRPCError } from '@trpc/server';
import { describe, expect, it } from 'vitest';
import { joinHousehold } from '../../src/households/application/join-household.js';
import { type AppDeps, createDeps, type JoinLimitBudgets } from '../../src/platform/deps.js';
import { createFakeIds } from '../../src/platform/ids.js';
import { createFakeTokens } from '../../src/platform/tokens.js';
import { callerFor, expectTrpcFailure } from '../support/caller.js';
import { makeUser } from '../support/factories.js';
import { useHarness } from '../support/harness.js';
import { seedHousehold } from './fixtures.js';

const harness = useHarness();

/**
 * The same wiring the harness builds, with small join budgets so a test can
 * exhaust one in a few calls instead of three hundred.
 */
function limitedDeps(joinLimits: Partial<JoinLimitBudgets>): AppDeps {
  const { db, clock } = harness();
  return createDeps({
    db,
    clock,
    ids: createFakeIds('limited'),
    tokens: createFakeTokens('limtoken'),
    joinLimits,
  });
}

describe('authorization', () => {
  it('rejects an anonymous caller with UNAUTHORIZED', async () => {
    const caller = callerFor(harness().deps, null);

    await expectTrpcFailure(caller.households.list(), 'UNAUTHORIZED', 'not_authenticated');
    await expectTrpcFailure(caller.me.get(), 'UNAUTHORIZED', 'not_authenticated');
  });

  it('rejects a signed-in stranger with FORBIDDEN not_a_member', async () => {
    const { deps, db } = harness();
    const { household } = await seedHousehold(harness());
    const stranger = await makeUser(db);
    const caller = callerFor(deps, stranger.id);

    await expectTrpcFailure(
      caller.households.get({ householdId: household.id }),
      'FORBIDDEN',
      'not_a_member',
    );
    await expectTrpcFailure(
      caller.households.members({ householdId: household.id }),
      'FORBIDDEN',
      'not_a_member',
    );
  });

  it('treats a member who left as a stranger again', async () => {
    const { deps, db } = harness();
    const { household } = await seedHousehold(harness(), { inviteCode: 'ABC23456' });
    const nomad = await makeUser(db);
    await joinHousehold(deps, { userId: nomad.id, code: 'ABC23456' });
    const caller = callerFor(deps, nomad.id);
    await caller.households.leave({ householdId: household.id });

    await expectTrpcFailure(
      caller.households.get({ householdId: household.id }),
      'FORBIDDEN',
      'not_a_member',
    );
  });

  it('rejects owner-only procedures for a plain member', async () => {
    const { deps } = harness();
    const { household, members } = await seedHousehold(harness(), { extraMembers: 1 });
    const member = members[0];
    if (member === undefined) throw new Error('expected an extra member');
    const caller = callerFor(deps, member.user.id);

    await expectTrpcFailure(
      caller.households.regenerateInvite({ householdId: household.id }),
      'FORBIDDEN',
      'owner_required',
    );
    await expectTrpcFailure(
      caller.households.update({ householdId: household.id, patch: { name: 'Nope' } }),
      'FORBIDDEN',
      'owner_required',
    );
    await expectTrpcFailure(
      caller.households.removeMember({
        householdId: household.id,
        memberId: member.member.id,
      }),
      'FORBIDDEN',
      'owner_required',
    );
  });

  it('refuses an owner who points an owner-only call at a household they are not in', async () => {
    const { deps } = harness();
    const mine = await seedHousehold(harness(), { name: 'Mine', inviteCode: 'AAA23456' });
    const theirs = await seedHousehold(harness(), {
      name: 'Theirs',
      inviteCode: 'BBB23456',
      extraMembers: 1,
    });
    const victim = theirs.members[0];
    if (victim === undefined) throw new Error('expected a member to aim at');
    // Owner of `mine`, complete stranger to `theirs`.
    const caller = callerFor(deps, mine.owner.user.id);

    await expectTrpcFailure(
      caller.households.update({ householdId: theirs.household.id, patch: { name: 'Taken' } }),
      'FORBIDDEN',
      'not_a_member',
    );
    await expectTrpcFailure(
      caller.households.regenerateInvite({ householdId: theirs.household.id }),
      'FORBIDDEN',
      'not_a_member',
    );
    await expectTrpcFailure(
      caller.households.removeMember({
        householdId: theirs.household.id,
        memberId: victim.member.id,
      }),
      'FORBIDDEN',
      'not_a_member',
    );
    await expectTrpcFailure(
      caller.households.leave({ householdId: theirs.household.id }),
      'FORBIDDEN',
      'not_a_member',
    );

    // Nothing about the other household moved.
    expect(await deps.repos.households.findById(theirs.household.id)).toMatchObject({
      name: 'Theirs',
      inviteCode: 'BBB23456',
    });
    expect(await deps.repos.members.listActive(theirs.household.id)).toHaveLength(2);
  });

  it('refuses a plain member who points a call at another household of their own', async () => {
    const { deps, db } = harness();
    const first = await seedHousehold(harness(), { name: 'First', inviteCode: 'AAA23456' });
    const second = await seedHousehold(harness(), { name: 'Second', inviteCode: 'BBB23456' });
    const nomad = await makeUser(db);
    await joinHousehold(deps, { userId: nomad.id, code: 'AAA23456' });
    const caller = callerFor(deps, nomad.id);

    // A member of `first` naming `second`, the household they never joined.
    await expectTrpcFailure(
      caller.households.get({ householdId: second.household.id }),
      'FORBIDDEN',
      'not_a_member',
    );
    await expectTrpcFailure(
      caller.households.update({ householdId: second.household.id, patch: { name: 'Nope' } }),
      'FORBIDDEN',
      'not_a_member',
    );
    await expectTrpcFailure(
      caller.households.leave({ householdId: second.household.id }),
      'FORBIDDEN',
      'not_a_member',
    );

    expect(await deps.repos.households.findById(second.household.id)).toMatchObject({
      name: 'Second',
    });
    expect(await deps.repos.members.listActive(first.household.id)).toHaveLength(2);
  });

  it('leaves an owner-only procedure without effect when a plain member calls it', async () => {
    const { deps } = harness();
    const { household, members } = await seedHousehold(harness(), {
      inviteCode: 'AAA23456',
      extraMembers: 2,
    });
    const [member, other] = members;
    if (member === undefined || other === undefined) throw new Error('expected two members');
    const caller = callerFor(deps, member.user.id);

    await expectTrpcFailure(
      caller.households.update({ householdId: household.id, patch: { name: 'Mine now' } }),
      'FORBIDDEN',
      'owner_required',
    );
    await expectTrpcFailure(
      caller.households.regenerateInvite({ householdId: household.id }),
      'FORBIDDEN',
      'owner_required',
    );
    await expectTrpcFailure(
      caller.households.removeMember({ householdId: household.id, memberId: other.member.id }),
      'FORBIDDEN',
      'owner_required',
    );

    expect(await deps.repos.households.findById(household.id)).toMatchObject({
      name: 'Casa Verde',
      inviteCode: 'AAA23456',
    });
    expect(await deps.repos.members.listActive(household.id)).toHaveLength(3);
  });

  it('lets the owner through the owner-only procedures', async () => {
    const { deps } = harness();
    const { household, owner, members } = await seedHousehold(harness(), { extraMembers: 1 });
    const target = members[0];
    if (target === undefined) throw new Error('expected an extra member');
    const caller = callerFor(deps, owner.user.id);

    await expect(
      caller.households.update({ householdId: household.id, patch: { name: 'Casa Azul' } }),
    ).resolves.toMatchObject({ name: 'Casa Azul' });
    await caller.households.removeMember({ householdId: household.id, memberId: target.member.id });

    expect(await caller.households.members({ householdId: household.id })).toHaveLength(1);
  });
});

describe('households router', () => {
  it('creates, lists and reads a household end to end', async () => {
    const { deps, db } = harness();
    const user = await makeUser(db, { name: 'Ada' });
    const caller = callerFor(deps, user.id);

    const created = await caller.households.create({
      name: 'Casa Verde',
      timezone: 'Europe/Madrid',
      catalogKeys: ['wash-dishes'],
    });

    expect(created.choresCreated).toBe(1);
    expect(await caller.households.list()).toMatchObject([
      { id: created.household.id, role: 'owner', memberCount: 1 },
    ]);
    expect(await caller.households.get({ householdId: created.household.id })).toMatchObject({
      memberCount: 1,
      role: 'owner',
    });
  });

  it('rejects an unknown timezone before it reaches the database', async () => {
    const { deps, db } = harness();
    const user = await makeUser(db);
    const caller = callerFor(deps, user.id);

    await expect(
      caller.households.create({ name: 'Casa', timezone: 'Mars/Olympus', catalogKeys: [] }),
    ).rejects.toThrow(/Unknown IANA time zone/);
  });

  it('reports a bad invite code as NOT_FOUND invalid_invite_code', async () => {
    const { deps, db } = harness();
    const user = await makeUser(db);
    const caller = callerFor(deps, user.id);

    await expectTrpcFailure(
      caller.households.join({ code: 'ZZZZZZZZ' }),
      'NOT_FOUND',
      'invalid_invite_code',
    );
  });

  it('rate limits invite-code guessing per user', async () => {
    const { deps, db } = harness();
    const user = await makeUser(db);
    const caller = callerFor(deps, user.id);

    for (let attempt = 0; attempt < 10; attempt += 1) {
      await expect(caller.households.join({ code: 'ZZZZZZZZ' })).rejects.toThrow();
    }

    await expectTrpcFailure(
      caller.households.join({ code: 'ZZZZZZZZ' }),
      'TOO_MANY_REQUESTS',
      'rate_limited',
    );

    // The limit is per user, so someone else is still free to try.
    const other = await makeUser(db);
    await expectTrpcFailure(
      callerFor(deps, other.id).households.join({ code: 'ZZZZZZZZ' }),
      'NOT_FOUND',
      'invalid_invite_code',
    );

    // And the original user is let back in once the window rolls over.
    harness().clock.advance(10 * 60 * 1000);
    await expectTrpcFailure(
      caller.households.join({ code: 'ZZZZZZZZ' }),
      'NOT_FOUND',
      'invalid_invite_code',
    );
  });

  it('counts wrong guesses only, never the joins that worked', async () => {
    const { db } = harness();
    const deps = limitedDeps({ user: 2 });
    const { household } = await seedHousehold(harness(), { inviteCode: 'JNMP2345' });
    const user = await makeUser(db);
    const caller = callerFor(deps, user.id);

    await expect(caller.households.join({ code: 'ZZZZZZZZ' })).rejects.toThrow();
    // A real join in the middle: it must not be charged to the guesser's budget.
    await expect(caller.households.join({ code: 'JNMP2345' })).resolves.toMatchObject({
      household: { id: household.id },
    });
    await expect(caller.households.join({ code: 'JNMP2345' })).resolves.toMatchObject({
      household: { id: household.id },
    });

    await expectTrpcFailure(
      caller.households.join({ code: 'YYYYYYYY' }),
      'NOT_FOUND',
      'invalid_invite_code',
    );
    await expectTrpcFailure(
      caller.households.join({ code: 'YYYYYYYY' }),
      'TOO_MANY_REQUESTS',
      'rate_limited',
    );
  });

  it('stops a guesser who keeps making new accounts from one address', async () => {
    const { db } = harness();
    const deps = limitedDeps({ user: 10, ip: 2, global: 100 });
    const address = '203.0.113.5';

    for (const _attempt of [1, 2]) {
      const burner = await makeUser(db);
      await expect(
        callerFor(deps, burner.id, address).households.join({ code: 'ZZZZZZZZ' }),
      ).rejects.toThrow();
    }

    const next = await makeUser(db);
    await expectTrpcFailure(
      callerFor(deps, next.id, address).households.join({ code: 'ZZZZZZZZ' }),
      'TOO_MANY_REQUESTS',
      'rate_limited',
    );

    // A household on another connection is unaffected by that address.
    const elsewhere = await makeUser(db);
    await expectTrpcFailure(
      callerFor(deps, elsewhere.id, '198.51.100.7').households.join({ code: 'ZZZZZZZZ' }),
      'NOT_FOUND',
      'invalid_invite_code',
    );
  });

  it('stops a sweep spread over many accounts and many addresses', async () => {
    const { db } = harness();
    const deps = limitedDeps({ user: 10, ip: 10, global: 2 });

    for (const address of ['203.0.113.5', '203.0.113.6']) {
      const burner = await makeUser(db);
      await expect(
        callerFor(deps, burner.id, address).households.join({ code: 'ZZZZZZZZ' }),
      ).rejects.toThrow();
    }

    const fresh = await makeUser(db);
    await expectTrpcFailure(
      callerFor(deps, fresh.id, '203.0.113.7').households.join({ code: 'ZZZZZZZZ' }),
      'TOO_MANY_REQUESTS',
      'rate_limited',
    );
  });

  // A single IPv6 subscriber is handed a whole /64 and can pick a new address
  // inside it per connection, so a per-address bucket would be no limit at all.
  it('counts one IPv6 prefix as one address however many it rotates through', async () => {
    const { db } = harness();
    const deps = limitedDeps({ user: 10, ip: 2, global: 100 });

    for (const address of ['2001:db8:1:2::1', '2001:db8:1:2:aaaa::9']) {
      const burner = await makeUser(db);
      await expect(
        callerFor(deps, burner.id, address).households.join({ code: 'ZZZZZZZZ' }),
      ).rejects.toThrow();
    }

    const next = await makeUser(db);
    await expectTrpcFailure(
      callerFor(deps, next.id, '2001:db8:1:2:ffff::7').households.join({ code: 'ZZZZZZZZ' }),
      'TOO_MANY_REQUESTS',
      'rate_limited',
    );

    // The neighbouring prefix is a different subscriber and keeps its own budget.
    const neighbour = await makeUser(db);
    await expectTrpcFailure(
      callerFor(deps, neighbour.id, '2001:db8:1:3::1').households.join({ code: 'ZZZZZZZZ' }),
      'NOT_FOUND',
      'invalid_invite_code',
    );
  });

  it('gives callers with no resolvable address one shared budget', async () => {
    const { db } = harness();
    const deps = limitedDeps({ user: 10, ip: 2, global: 100 });

    for (const _attempt of [1, 2]) {
      const burner = await makeUser(db);
      await expect(
        callerFor(deps, burner.id, null).households.join({ code: 'ZZZZZZZZ' }),
      ).rejects.toThrow();
    }

    const next = await makeUser(db);
    await expectTrpcFailure(
      callerFor(deps, next.id, null).households.join({ code: 'ZZZZZZZZ' }),
      'TOO_MANY_REQUESTS',
      'rate_limited',
    );
  });

  it('validates defaultReminderTime as HH:mm before it reaches the database', async () => {
    const { deps } = harness();
    const { household, owner } = await seedHousehold(harness());
    const caller = callerFor(deps, owner.user.id);

    for (const badTime of ['9:00', '24:00', '12:60']) {
      const error = await caller.households
        .update({ householdId: household.id, patch: { defaultReminderTime: badTime as never } })
        .then(() => null)
        .catch((caught: unknown) => caught);
      expect(error, `expected ${badTime} to be rejected`).toBeInstanceOf(TRPCError);
      expect((error as TRPCError).code).toBe('BAD_REQUEST');
    }

    await expect(
      caller.households.update({
        householdId: household.id,
        patch: { defaultReminderTime: '09:00' },
      }),
    ).resolves.toMatchObject({ defaultReminderTime: '09:00' });
  });

  it('exposes the failure reason to clients in the error data', async () => {
    const { deps, db } = harness();
    const { household } = await seedHousehold(harness());
    const stranger = await makeUser(db);
    const caller = callerFor(deps, stranger.id);

    const error = await caller.households
      .get({ householdId: household.id })
      .then(() => null)
      .catch((caught: unknown) => caught);

    expect((error as { message: string }).message).toBe('not_a_member');
  });
});

describe('me router', () => {
  it('reads and updates the caller profile', async () => {
    const { deps, db } = harness();
    const user = await makeUser(db, { name: 'Ada' });
    const caller = callerFor(deps, user.id);

    expect(await caller.me.get()).toMatchObject({ name: 'Ada', locale: 'en', avatarKey: 'cat' });

    const updated = await caller.me.update({ name: 'Ada L.', locale: 'es', avatarKey: 'fox' });
    expect(updated).toMatchObject({ name: 'Ada L.', locale: 'es', avatarKey: 'fox' });
  });

  it('rejects a locale the app cannot render', async () => {
    const { deps, db } = harness();
    const user = await makeUser(db);

    await expect(callerFor(deps, user.id).me.update({ locale: 'fr' as never })).rejects.toThrow();
  });
});
