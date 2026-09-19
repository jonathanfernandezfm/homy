import type { AppDeps } from '../../platform/deps.js';
import { notFound } from '../../platform/errors.js';

export interface LeaveHouseholdInput {
  readonly householdId: string;
  readonly memberId: string;
}

/**
 * Leaving never blocks and never deletes the household: an owner on their way
 * out hands the keys to the longest-standing member, and the last member out
 * leaves the place standing so it can be re-joined with the same invite code.
 */
export async function leaveHousehold(deps: AppDeps, input: LeaveHouseholdInput): Promise<void> {
  await deps.transaction(async (repos) => {
    const member = await repos.members.findById(input.memberId);
    if (member === null || member.householdId !== input.householdId || member.leftAt !== null) {
      throw notFound('member_not_found');
    }

    if (member.role === 'owner') {
      const active = await repos.members.listActive(input.householdId);
      // `listActive` is ordered by tenure, so the first other member is the heir.
      const heir = active.find((candidate) => candidate.id !== member.id);
      if (heir !== undefined) await repos.members.setRole(heir.id, 'owner');
    }

    await repos.members.markLeft(member.id, deps.clock.now());
  });
}
