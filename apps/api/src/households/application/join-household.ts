import { DomainError, normalizeInviteCode } from '@homy/domain';
import { isUniqueViolation } from '../../platform/db/errors.js';
import type { AppDeps, Repositories } from '../../platform/deps.js';
import { publishEdit } from '../../platform/events.js';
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

interface JoinOutcome extends JoinHouseholdResult {
  /** `false` when the caller was already an active member: nothing changed. */
  readonly joined: boolean;
}

/** A household without an active owner would have nobody who can manage it. */
async function roleForJoiner(repos: Repositories, householdId: string) {
  const active = await repos.members.listActive(householdId);
  return active.some((member) => member.role === 'owner') ? 'member' : 'owner';
}

async function joinOnce(deps: AppDeps, code: string, userId: string): Promise<JoinOutcome> {
  return deps.transaction(async (repos) => {
    const found = await repos.households.findByInviteCode(code);
    if (found === null) throw new DomainError('invalid_invite_code');

    // Hold the household while this membership is decided: two people joining
    // an ownerless household at the same moment would otherwise both read
    // "nobody owns this" and both be made owner. First lock of the global order
    // (household → membership → chore → chore_log → task, spec §9).
    const household = await repos.households.lockById(found.id);
    if (household === null) throw new DomainError('invalid_invite_code');

    // The lookup above happened before the row was held, so a removal may have
    // rotated the code in between — and a removal rotates the code precisely to
    // take it away from the person now waiting on this lock. The code has to
    // still be this household's once the row is actually held (spec §3.2).
    if (household.inviteCode !== code) throw new DomainError('invalid_invite_code');

    const existing = await repos.members.findByHouseholdAndUser(household.id, userId);
    if (existing !== null && existing.leftAt === null) {
      return { household, member: existing, joined: false };
    }

    const role = await roleForJoiner(repos, household.id);
    const joinedAt = deps.clock.now();
    const member =
      existing === null
        ? await repos.members.insert({
            id: deps.ids.next(),
            householdId: household.id,
            userId,
            role,
            joinedAt,
          })
        : await repos.members.reactivate(existing.id, joinedAt, role);

    return { household, member, joined: true };
  });
}

async function joinWithRetry(deps: AppDeps, code: string, userId: string): Promise<JoinOutcome> {
  try {
    return await joinOnce(deps, code, userId);
  } catch (error) {
    // Two first joins by the same person at the same time: one of them inserts
    // the membership, the other trips the unique index. A failed statement
    // poisons its Postgres transaction, so the second look happens in a fresh
    // one — and finds the row the winner wrote, which is the same answer the
    // caller would have got had they arrived a moment later.
    if (!isUniqueViolation(error)) throw error;
    return joinOnce(deps, code, userId);
  }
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

  const { household, member, joined } = await joinWithRetry(deps, code, input.userId);
  if (joined) await publishEdit(deps.events, household.id, 'membership');
  return { household, member };
}
