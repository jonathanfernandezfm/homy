import type { AppDeps } from '../../platform/deps.js';
import type { MemberProfile } from './ports.js';

export interface ListMembersInput {
  readonly householdId: string;
}

/** Active members with their points balance; members who left are not listed. */
export function listMembers(deps: AppDeps, input: ListMembersInput): Promise<MemberProfile[]> {
  return deps.repos.members.listProfiles(input.householdId);
}
