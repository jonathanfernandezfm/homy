import { DomainError, normalizeInviteCode } from '@homy/domain';
import type { AppDeps, Repositories } from '../../platform/deps.js';
import type { HouseholdRecord, MemberRecord } from './ports.js';

export interface JoinHouseholdInput {
  readonly userId: string;
  /** As typed by a human: case and dashes are forgiven. */
  readonly code: string;
}

export interface JoinHouseholdResult {
  readonly household: HouseholdRecord;
  readonly member: MemberRecord;
}

/** A household without an active owner would have nobody who can manage it. */
async function roleForJoiner(repos: Repositories, householdId: string) {
  const active = await repos.members.listActive(householdId);
  return active.some((member) => member.role === 'owner') ? 'member' : 'owner';
}

/**
 * Joining is idempotent by design: the invite code lives in a group chat, so
 * tapping it twice — or after leaving — must never produce a second membership.
 */
export async function joinHousehold(
  deps: AppDeps,
  input: JoinHouseholdInput,
): Promise<JoinHouseholdResult> {
  const code = normalizeInviteCode(input.code);
  if (code === null) throw new DomainError('invalid_invite_code');

  return deps.transaction(async (repos) => {
    const household = await repos.households.findByInviteCode(code);
    if (household === null) throw new DomainError('invalid_invite_code');

    const existing = await repos.members.findByHouseholdAndUser(household.id, input.userId);
    if (existing !== null && existing.leftAt === null) return { household, member: existing };

    const role = await roleForJoiner(repos, household.id);
    const joinedAt = deps.clock.now();
    const member =
      existing === null
        ? await repos.members.insert({
            id: deps.ids.next(),
            householdId: household.id,
            userId: input.userId,
            role,
            joinedAt,
          })
        : await repos.members.reactivate(existing.id, joinedAt, role);

    return { household, member };
  });
}
