import { INVITE_CODE_LENGTH } from '@hofy/domain';
import type { MemberRecord } from '../../src/households/application/ports.js';
import type { UserRow } from '../../src/platform/db/schema.js';
import { makeUser } from '../support/factories.js';
import type { Harness } from '../support/harness.js';

export interface SeededMember {
  readonly user: UserRow;
  readonly member: MemberRecord;
}

export interface SeedHouseholdOptions {
  readonly name?: string;
  readonly inviteCode?: string;
  /** The zone every local date and reminder time of this household is read in. */
  readonly timezone?: string;
  /** Members added after the owner, one minute apart so tenure is unambiguous. */
  readonly extraMembers?: number;
}

const MEMBER_SPACING_MS = 60 * 1000;

/**
 * A household with an owner and optional extra members, created through the
 * repositories rather than the use-cases so a test can start from any shape.
 */
export async function seedHousehold(harness: Harness, options: SeedHouseholdOptions = {}) {
  const { deps, db, clock } = harness;
  const id = deps.ids.next();
  const household = await deps.repos.households.insert({
    id,
    name: options.name ?? 'Casa Verde',
    timezone: options.timezone ?? 'Europe/Madrid',
    inviteCode:
      options.inviteCode ??
      id
        .slice(-INVITE_CODE_LENGTH)
        .padStart(INVITE_CODE_LENGTH, 'X')
        .toUpperCase()
        .replace(/[^A-Z2-9]/g, 'X'),
  });

  const ownerUser = await makeUser(db, { name: 'Owner' });
  const owner: SeededMember = {
    user: ownerUser,
    member: await deps.repos.members.insert({
      id: deps.ids.next(),
      householdId: household.id,
      userId: ownerUser.id,
      role: 'owner',
      joinedAt: clock.now(),
    }),
  };

  const members: SeededMember[] = [];
  for (let index = 0; index < (options.extraMembers ?? 0); index += 1) {
    const memberUser = await makeUser(db, { name: `Member ${index + 1}` });
    members.push({
      user: memberUser,
      member: await deps.repos.members.insert({
        id: deps.ids.next(),
        householdId: household.id,
        userId: memberUser.id,
        role: 'member',
        joinedAt: new Date(clock.now().getTime() + (index + 1) * MEMBER_SPACING_MS),
      }),
    });
  }

  return { household, owner, members };
}
