import type { AppDeps } from '../../platform/deps.js';
import { notFound } from '../../platform/errors.js';
import type { UserPatch, UserProfile } from './ports.js';

export interface UpdateMeInput {
  readonly userId: string;
  readonly patch: UserPatch;
}

export async function updateMe(deps: AppDeps, input: UpdateMeInput): Promise<UserProfile> {
  const updated = await deps.repos.users.update(input.userId, input.patch);
  if (updated === null) throw notFound('user_not_found');
  return updated;
}
