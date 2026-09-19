import { describe, expect, it } from 'vitest';
import { joinHousehold } from '../../src/households/application/join-household.js';
import { callerFor, expectTrpcFailure } from '../support/caller.js';
import { makeUser } from '../support/factories.js';
import { useHarness } from '../support/harness.js';
import { seedHousehold } from './fixtures.js';

const harness = useHarness();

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
    const { household } = await seedHousehold(harness(), { inviteCode: 'ABC234' });
    const nomad = await makeUser(db);
    await joinHousehold(deps, { userId: nomad.id, code: 'ABC234' });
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
      caller.households.join({ code: 'ZZZZZZ' }),
      'NOT_FOUND',
      'invalid_invite_code',
    );
  });

  it('rate limits invite-code guessing per user', async () => {
    const { deps, db } = harness();
    const user = await makeUser(db);
    const caller = callerFor(deps, user.id);

    for (let attempt = 0; attempt < 10; attempt += 1) {
      await expect(caller.households.join({ code: 'ZZZZZZ' })).rejects.toThrow();
    }

    await expectTrpcFailure(
      caller.households.join({ code: 'ZZZZZZ' }),
      'TOO_MANY_REQUESTS',
      'rate_limited',
    );

    // The limit is per user, so someone else is still free to try.
    const other = await makeUser(db);
    await expectTrpcFailure(
      callerFor(deps, other.id).households.join({ code: 'ZZZZZZ' }),
      'NOT_FOUND',
      'invalid_invite_code',
    );

    // And the original user is let back in once the window rolls over.
    harness().clock.advance(10 * 60 * 1000);
    await expectTrpcFailure(
      caller.households.join({ code: 'ZZZZZZ' }),
      'NOT_FOUND',
      'invalid_invite_code',
    );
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
