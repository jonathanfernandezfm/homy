import type { AvatarKey, LocalTime, MemberColor, Plan } from '@homy/domain';
import type { MembershipRole } from '../../platform/db/schema.js';

export interface HouseholdRecord {
  readonly id: string;
  readonly name: string;
  readonly timezone: string;
  readonly inviteCode: string;
  readonly plan: Plan;
  readonly streakThreshold: number;
  readonly defaultReminderTime: LocalTime;
  readonly createdAt: Date;
}

export interface NewHousehold {
  readonly id: string;
  readonly name: string;
  readonly timezone: string;
  readonly inviteCode: string;
}

export interface HouseholdPatch {
  readonly name?: string;
  readonly timezone?: string;
  readonly streakThreshold?: number;
  readonly defaultReminderTime?: LocalTime;
}

/** One entry of `households.list`: enough to render the switcher. */
export interface HouseholdSummary {
  readonly id: string;
  readonly name: string;
  readonly timezone: string;
  readonly role: MembershipRole;
  readonly memberCount: number;
  readonly joinedAt: Date;
}

export interface HouseholdRepository {
  insert(household: NewHousehold): Promise<HouseholdRecord>;
  findById(id: string): Promise<HouseholdRecord | null>;
  /**
   * Reads the household and holds its row until the transaction ends. Every
   * write that decides who is in the household and who owns it takes this
   * lock first, so two of them can never run on the same stale picture.
   */
  lockById(id: string): Promise<HouseholdRecord | null>;
  findByInviteCode(inviteCode: string): Promise<HouseholdRecord | null>;
  update(id: string, patch: HouseholdPatch): Promise<HouseholdRecord | null>;
  setInviteCode(id: string, inviteCode: string): Promise<HouseholdRecord | null>;
  /** Households the user is an active member of, oldest membership first. */
  listForUser(userId: string): Promise<HouseholdSummary[]>;
}

export interface MemberRecord {
  readonly id: string;
  readonly householdId: string;
  readonly userId: string;
  readonly role: MembershipRole;
  readonly joinedAt: Date;
  readonly leftAt: Date | null;
}

/** A member as the household screen shows them. */
export interface MemberProfile {
  readonly id: string;
  readonly userId: string;
  readonly name: string;
  readonly avatarKey: AvatarKey;
  readonly avatarColor: MemberColor;
  readonly role: MembershipRole;
  readonly joinedAt: Date;
  readonly points: number;
}

export interface NewMember {
  readonly id: string;
  readonly householdId: string;
  readonly userId: string;
  readonly role: MembershipRole;
  readonly joinedAt: Date;
}

export interface MemberRepository {
  insert(member: NewMember): Promise<MemberRecord>;
  findById(id: string): Promise<MemberRecord | null>;
  findByHouseholdAndUser(householdId: string, userId: string): Promise<MemberRecord | null>;
  /**
   * Reads the membership and holds its row until the transaction ends, so two
   * writers spending the same member's points cannot both read the same balance.
   */
  lockById(id: string): Promise<MemberRecord | null>;
  /** Active members only, oldest first — "longest-standing" reads off the top. */
  listActive(householdId: string): Promise<MemberRecord[]>;
  /** Active members with their profile and points balance, oldest first. */
  listProfiles(householdId: string): Promise<MemberProfile[]>;
  setRole(id: string, role: MembershipRole): Promise<void>;
  markLeft(id: string, leftAt: Date): Promise<void>;
  reactivate(id: string, joinedAt: Date, role: MembershipRole): Promise<MemberRecord>;
}

export interface SeedChore {
  readonly id: string;
  readonly householdId: string;
  readonly catalogKey: string;
  readonly qrToken: string;
  readonly sortOrder: number;
}

/** Writes the starter chores a new household picked during onboarding. */
export interface ChoreSeeder {
  seedFromCatalog(chores: readonly SeedChore[]): Promise<number>;
}
