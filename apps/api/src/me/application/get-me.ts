import type { AppDeps } from '../../platform/deps.js';
import { notFound } from '../../platform/errors.js';
import type { UserProfile } from './ports.js';

export interface GetMeInput {
  readonly userId: string;
}

export async function getMe(deps: AppDeps, input: GetMeInput): Promise<UserProfile> {
  const profile = await deps.repos.users.findById(input.userId);
  if (profile === null) throw notFound('user_not_found');
  return profile;
}
