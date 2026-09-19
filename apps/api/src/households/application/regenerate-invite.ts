import type { AppDeps } from '../../platform/deps.js';
import { notFound } from '../../platform/errors.js';
import { withFreshInviteCode } from './invite-code.js';
import type { HouseholdRecord } from './ports.js';

export interface RegenerateInviteInput {
  readonly householdId: string;
}

/** Rotates the code when it has been shared too widely; the old one dies at once. */
export async function regenerateInvite(
  deps: AppDeps,
  input: RegenerateInviteInput,
): Promise<HouseholdRecord> {
  const updated = await withFreshInviteCode(deps.random, (inviteCode) =>
    deps.repos.households.setInviteCode(input.householdId, inviteCode),
  );
  if (updated === null) throw notFound('household_not_found');
  return updated;
}
