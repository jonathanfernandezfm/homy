import type { AppDeps } from '../../platform/deps.js';
import { badRequest, notFound } from '../../platform/errors.js';

export interface RemoveMemberInput {
  readonly householdId: string;
  /** The owner doing the removing; authorization already happened upstream. */
  readonly actorMemberId: string;
  readonly memberId: string;
}

export async function removeMember(deps: AppDeps, input: RemoveMemberInput): Promise<void> {
  if (input.memberId === input.actorMemberId) throw badRequest('cannot_remove_self');

  const member = await deps.repos.members.findById(input.memberId);
  if (member === null || member.householdId !== input.householdId || member.leftAt !== null) {
    throw notFound('member_not_found');
  }

  await deps.repos.members.markLeft(member.id, deps.clock.now());
}
