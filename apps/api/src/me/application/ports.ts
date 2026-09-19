import type { AvatarKey, MemberColor } from '@homy/domain';

export interface UserProfile {
  readonly id: string;
  readonly name: string;
  readonly email: string;
  readonly avatarKey: AvatarKey;
  readonly avatarColor: MemberColor;
  readonly locale: string;
}

export interface UserPatch {
  readonly name?: string;
  readonly avatarKey?: AvatarKey;
  readonly avatarColor?: MemberColor;
  readonly locale?: string;
}

export interface UserRepository {
  findById(id: string): Promise<UserProfile | null>;
  update(id: string, patch: UserPatch): Promise<UserProfile | null>;
}
