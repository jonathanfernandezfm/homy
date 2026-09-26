import type { AppDeps } from '../../platform/deps.js';
import { notFound } from '../../platform/errors.js';
import { publishEdit } from '../../platform/events.js';
import type { UserPatch, UserProfile } from './ports.js';

export interface UpdateMeInput {
  readonly userId: string;
  readonly patch: UserPatch;
}

/** What the other members see of you; the language you read the app in is yours alone. */
function isVisibleToOthers(patch: UserPatch): boolean {
  return (
    patch.name !== undefined || patch.avatarKey !== undefined || patch.avatarColor !== undefined
  );
}

export async function updateMe(deps: AppDeps, input: UpdateMeInput): Promise<UserProfile> {
  const updated = await deps.repos.users.update(input.userId, input.patch);
  if (updated === null) throw notFound('user_not_found');

  if (isVisibleToOthers(input.patch)) {
    // A profile is shared by every household the user is in, so each of them
    // is told; one they have left no longer shows it as a member's.
    const households = await deps.repos.households.listForUser(input.userId);
    for (const household of households) {
      await publishEdit(deps.events, household.id, 'member_profile');
    }
  }
  return updated;
}
