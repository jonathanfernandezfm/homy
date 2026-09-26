import type { AppDeps } from '../../platform/deps.js';
import { badRequest, notFound } from '../../platform/errors.js';
import { publishEdit } from '../../platform/events.js';
import { withFreshInviteCode } from './invite-code.js';
import type { HouseholdRecord } from './ports.js';

export interface RemoveMemberInput {
  readonly householdId: string;
  /** The owner doing the removing; authorization already happened upstream. */
  readonly actorMemberId: string;
  readonly memberId: string;
}

/**
 * Removing someone also rotates the invite code, in the same transaction: the
 * code they were let in with is still in their chat history, and without this
 * they would simply type it again. Everyone else is handed the new code by the
 * owner, who gets it back here.
 */
export async function removeMember(
  deps: AppDeps,
  input: RemoveMemberInput,
): Promise<HouseholdRecord> {
  if (input.memberId === input.actorMemberId) throw badRequest('cannot_remove_self');

  // The retry wraps the transaction, not a statement inside it: a failed
  // statement poisons a Postgres transaction, so a code collision has to roll
  // the removal back and start over.
  const household = await withFreshInviteCode(deps.random, (inviteCode) =>
    deps.transaction(async (repos) => {
      // Household before membership, the global lock order every transaction
      // follows (household → membership → chore → chore_log → task, spec §9).
      const household = await repos.households.lockById(input.householdId);
      if (household === null) throw notFound('household_not_found');

      const member = await repos.members.findById(input.memberId);
      if (member === null || member.householdId !== input.householdId || member.leftAt !== null) {
        throw notFound('member_not_found');
      }

      // Order matters: `markLeft` must run BEFORE the invite code is rotated.
      // `invite_code` is a key column (unique index), so `setInviteCode`
      // escalates the household lock from `no key update` to `update` and waits
      // for every foreign-key `key share` holder. Doing the membership write
      // first means this transaction never holds that stronger lock while it
      // waits on a membership row. Reversed, a concurrent `tasks.pass`
      // deadlocks with `40P01` (reproduced on Postgres 17).
      await repos.members.markLeft(member.id, deps.clock.now());

      const rotated = await repos.households.setInviteCode(household.id, inviteCode);
      if (rotated === null) throw notFound('household_not_found');
      return rotated;
    }),
  );

  // One announcement covers the new invite code too: a membership change
  // already refreshes everything a new code does.
  await publishEdit(deps.events, household.id, 'membership');
  return household;
}
