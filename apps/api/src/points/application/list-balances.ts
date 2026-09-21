import type { AvatarKey, MemberColor } from '@hofy/domain';
import type { AppDeps } from '../../platform/deps.js';

export interface MemberBalance {
  readonly memberId: string;
  readonly userId: string;
  readonly name: string;
  readonly avatarKey: AvatarKey;
  readonly avatarColor: MemberColor;
  readonly points: number;
}

export interface ListBalancesInput {
  readonly householdId: string;
}

/** Every active member and what they have banked, longest-standing first. */
export async function listBalances(
  deps: AppDeps,
  input: ListBalancesInput,
): Promise<MemberBalance[]> {
  const profiles = await deps.repos.members.listProfiles(input.householdId);
  return profiles.map((profile) => ({
    memberId: profile.id,
    userId: profile.userId,
    name: profile.name,
    avatarKey: profile.avatarKey,
    avatarColor: profile.avatarColor,
    points: profile.points,
  }));
}
