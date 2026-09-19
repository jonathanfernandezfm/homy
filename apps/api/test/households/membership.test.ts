import { isDomainError } from '@homy/domain';
import { describe, expect, it } from 'vitest';
import { getHousehold } from '../../src/households/application/get-household.js';
import { joinHousehold } from '../../src/households/application/join-household.js';
import { leaveHousehold } from '../../src/households/application/leave-household.js';
import { listHouseholds } from '../../src/households/application/list-households.js';
import { listMembers } from '../../src/households/application/list-members.js';
import { regenerateInvite } from '../../src/households/application/regenerate-invite.js';
import { removeMember } from '../../src/households/application/remove-member.js';
import { updateHousehold } from '../../src/households/application/update-household.js';
import { pointsEntry } from '../../src/platform/db/schema.js';
import { makeUser } from '../support/factories.js';
import { useHarness } from '../support/harness.js';
import { seedHousehold } from './fixtures.js';

const harness = useHarness();

async function expectReason(promise: Promise<unknown>, reason: string): Promise<void> {
  await expect(promise).rejects.toSatisfy(
    (error: unknown) =>
      (isDomainError(error) || error instanceof Error) &&
      (error as { reason?: string }).reason === reason,
  );
}

describe('joinHousehold', () => {
  it('adds the user as a plain member using a code typed with spaces and lowercase', async () => {
    const { deps, db } = harness();
    const { household } = await seedHousehold(harness(), { inviteCode: 'ABC234' });
    const newcomer = await makeUser(db, { name: 'Lin' });

    const result = await joinHousehold(deps, { userId: newcomer.id, code: ' abc-234 ' });

    expect(result.household.id).toBe(household.id);
    expect(result.member.role).toBe('member');
    expect(await deps.repos.members.listActive(household.id)).toHaveLength(2);
  });

  it('is idempotent: joining twice returns the same membership', async () => {
    const { deps, db } = harness();
    const { household } = await seedHousehold(harness(), { inviteCode: 'ABC234' });
    const newcomer = await makeUser(db);

    const first = await joinHousehold(deps, { userId: newcomer.id, code: 'ABC234' });
    const second = await joinHousehold(deps, { userId: newcomer.id, code: 'ABC234' });

    expect(second.member.id).toBe(first.member.id);
    expect(await deps.repos.members.listActive(household.id)).toHaveLength(2);
  });

  it('reactivates a membership after the member left', async () => {
    const { deps, db } = harness();
    const { household } = await seedHousehold(harness(), { inviteCode: 'ABC234' });
    const newcomer = await makeUser(db);
    const joined = await joinHousehold(deps, { userId: newcomer.id, code: 'ABC234' });
    await leaveHousehold(deps, { householdId: household.id, memberId: joined.member.id });

    harness().clock.advance(24 * 60 * 60 * 1000);
    const rejoined = await joinHousehold(deps, { userId: newcomer.id, code: 'ABC234' });

    expect(rejoined.member.id).toBe(joined.member.id);
    expect(rejoined.member.leftAt).toBeNull();
    expect(rejoined.member.joinedAt.toISOString()).toBe('2026-09-20T10:00:00.000Z');
  });

  it('promotes the joiner when the household has no active owner left', async () => {
    const { deps, db } = harness();
    const { household, owner } = await seedHousehold(harness(), { inviteCode: 'ABC234' });
    await leaveHousehold(deps, { householdId: household.id, memberId: owner.member.id });
    const newcomer = await makeUser(db);

    const result = await joinHousehold(deps, { userId: newcomer.id, code: 'ABC234' });

    expect(result.member.role).toBe('owner');
  });

  it('rejects a code that matches no household', async () => {
    const { deps, db } = harness();
    await seedHousehold(harness(), { inviteCode: 'ABC234' });
    const newcomer = await makeUser(db);

    await expectReason(
      joinHousehold(deps, { userId: newcomer.id, code: 'ZZZZZZ' }),
      'invalid_invite_code',
    );
  });

  it('rejects a code that is not even shaped like one', async () => {
    const { deps, db } = harness();
    const newcomer = await makeUser(db);

    await expectReason(
      joinHousehold(deps, { userId: newcomer.id, code: 'nope' }),
      'invalid_invite_code',
    );
  });
});

describe('leaveHousehold', () => {
  it('hands ownership to the longest-standing member when the owner leaves', async () => {
    const { deps } = harness();
    const { household, owner, members } = await seedHousehold(harness(), { extraMembers: 2 });

    await leaveHousehold(deps, { householdId: household.id, memberId: owner.member.id });

    const active = await deps.repos.members.listActive(household.id);
    expect(active.map((member) => member.id)).toEqual(members.map((member) => member.member.id));
    expect(active[0]?.role).toBe('owner');
    expect(active[1]?.role).toBe('member');
  });

  it('keeps the household when its last member leaves', async () => {
    const { deps } = harness();
    const { household, owner } = await seedHousehold(harness());

    await leaveHousehold(deps, { householdId: household.id, memberId: owner.member.id });

    expect(await deps.repos.members.listActive(household.id)).toEqual([]);
    expect(await deps.repos.households.findById(household.id)).not.toBeNull();
  });

  it('does not touch other roles when a plain member leaves', async () => {
    const { deps } = harness();
    const { household, owner, members } = await seedHousehold(harness(), { extraMembers: 1 });
    const leaver = members[0];
    if (leaver === undefined) throw new Error('expected an extra member');

    await leaveHousehold(deps, { householdId: household.id, memberId: leaver.member.id });

    const active = await deps.repos.members.listActive(household.id);
    expect(active.map((member) => member.id)).toEqual([owner.member.id]);
    expect(active[0]?.role).toBe('owner');
  });
});

describe('removeMember', () => {
  it('marks the target as left', async () => {
    const { deps } = harness();
    const { household, owner, members } = await seedHousehold(harness(), { extraMembers: 1 });
    const target = members[0];
    if (target === undefined) throw new Error('expected an extra member');

    await removeMember(deps, {
      householdId: household.id,
      actorMemberId: owner.member.id,
      memberId: target.member.id,
    });

    expect(await deps.repos.members.listActive(household.id)).toHaveLength(1);
  });

  it('refuses to remove yourself: that is what leaving is for', async () => {
    const { deps } = harness();
    const { household, owner } = await seedHousehold(harness(), { extraMembers: 1 });

    await expectReason(
      removeMember(deps, {
        householdId: household.id,
        actorMemberId: owner.member.id,
        memberId: owner.member.id,
      }),
      'cannot_remove_self',
    );
  });

  it('refuses to remove someone from another household', async () => {
    const { deps } = harness();
    const { household, owner } = await seedHousehold(harness(), { inviteCode: 'AAA234' });
    const other = await seedHousehold(harness(), { inviteCode: 'BBB234' });

    await expectReason(
      removeMember(deps, {
        householdId: household.id,
        actorMemberId: owner.member.id,
        memberId: other.owner.member.id,
      }),
      'member_not_found',
    );
  });
});

describe('listMembers', () => {
  it('returns active members with profile, role and points balance', async () => {
    const { deps, db } = harness();
    const { household, owner, members } = await seedHousehold(harness(), { extraMembers: 1 });
    const other = members[0];
    if (other === undefined) throw new Error('expected an extra member');

    await db.insert(pointsEntry).values([
      {
        id: 'points-1',
        householdId: household.id,
        memberId: owner.member.id,
        delta: 15,
        reason: 'chore_log',
      },
      {
        id: 'points-2',
        householdId: household.id,
        memberId: owner.member.id,
        delta: -10,
        reason: 'pass_spent',
      },
    ]);

    const list = await listMembers(deps, { householdId: household.id });

    expect(list).toHaveLength(2);
    expect(list[0]).toMatchObject({
      id: owner.member.id,
      name: owner.user.name,
      role: 'owner',
      avatarKey: 'cat',
      points: 5,
    });
    expect(list[1]).toMatchObject({ id: other.member.id, role: 'member', points: 0 });
  });

  it('drops members who left', async () => {
    const { deps } = harness();
    const { household, members } = await seedHousehold(harness(), { extraMembers: 1 });
    const leaver = members[0];
    if (leaver === undefined) throw new Error('expected an extra member');
    await leaveHousehold(deps, { householdId: household.id, memberId: leaver.member.id });

    expect(await listMembers(deps, { householdId: household.id })).toHaveLength(1);
  });
});

describe('listHouseholds', () => {
  it('lists the households a user belongs to with their role and member count', async () => {
    const { deps, db } = harness();
    const first = await seedHousehold(harness(), { inviteCode: 'AAA234', extraMembers: 1 });
    const second = await seedHousehold(harness(), { inviteCode: 'BBB234' });
    const nomad = await makeUser(db);
    await joinHousehold(deps, { userId: nomad.id, code: 'AAA234' });
    await joinHousehold(deps, { userId: nomad.id, code: 'BBB234' });

    const list = await listHouseholds(deps, { userId: nomad.id });

    expect(list.map((entry) => entry.id)).toEqual([first.household.id, second.household.id]);
    expect(list[0]).toMatchObject({ role: 'member', memberCount: 3 });
    expect(list[1]).toMatchObject({ role: 'member', memberCount: 2 });
  });

  it('forgets households the user has left', async () => {
    const { deps, db } = harness();
    await seedHousehold(harness(), { inviteCode: 'AAA234' });
    const nomad = await makeUser(db);
    const joined = await joinHousehold(deps, { userId: nomad.id, code: 'AAA234' });
    await leaveHousehold(deps, {
      householdId: joined.household.id,
      memberId: joined.member.id,
    });

    expect(await listHouseholds(deps, { userId: nomad.id })).toEqual([]);
  });
});

describe('getHousehold and updateHousehold', () => {
  it('returns the household with the caller membership and member count', async () => {
    const { deps } = harness();
    const { household, owner } = await seedHousehold(harness(), { extraMembers: 1 });

    const view = await getHousehold(deps, { householdId: household.id, member: owner.member });

    expect(view.household.id).toBe(household.id);
    expect(view.memberCount).toBe(2);
    expect(view.role).toBe('owner');
  });

  it('renames a household and changes its timezone', async () => {
    const { deps } = harness();
    const { household } = await seedHousehold(harness());

    const updated = await updateHousehold(deps, {
      householdId: household.id,
      patch: { name: 'Casa Azul', timezone: 'America/Bogota', streakThreshold: 5 },
    });

    expect(updated).toMatchObject({
      name: 'Casa Azul',
      timezone: 'America/Bogota',
      streakThreshold: 5,
    });
  });
});

describe('regenerateInvite', () => {
  it('replaces the invite code so an old one stops working', async () => {
    const { deps, db } = harness();
    const { household } = await seedHousehold(harness(), { inviteCode: 'ABC234' });

    harness().setInviteCodes(['MNP345']);
    const updated = await regenerateInvite(deps, { householdId: household.id });
    const newcomer = await makeUser(db);

    expect(updated.inviteCode).toBe('MNP345');
    await expectReason(
      joinHousehold(deps, { userId: newcomer.id, code: 'ABC234' }),
      'invalid_invite_code',
    );
    await expect(
      joinHousehold(deps, { userId: newcomer.id, code: 'MNP345' }),
    ).resolves.toMatchObject({ household: { id: household.id } });
  });

  it('draws again when the new code collides with another household', async () => {
    const { deps } = harness();
    await seedHousehold(harness(), { inviteCode: 'TAKEN2' });
    const { household } = await seedHousehold(harness(), { inviteCode: 'ABC234' });

    harness().setInviteCodes(['TAKEN2', 'FREE34']);
    const updated = await regenerateInvite(deps, { householdId: household.id });

    expect(updated.inviteCode).toBe('FREE34');
  });
});
