import type { AvatarKey, IconKey, LocalDate, MemberColor } from '@homy/domain';

/** Buckets a series is cut into; `day` for short periods, ISO `week` for long ones. */
export type StatsBucket = 'day' | 'week';

/**
 * One household's window, resolved before any query runs. `from`/`to` are local
 * dates in `timezone` and both ends are inclusive, so every query converts
 * `timestamptz` to that zone before it compares anything (spec §3).
 */
export interface StatsWindow {
  readonly householdId: string;
  readonly timezone: string;
  readonly from: LocalDate;
  readonly to: LocalDate;
}

/** Everyone who has ever been in the household, so past work keeps its face. */
export interface StatsMemberRow {
  readonly memberId: string;
  readonly name: string;
  readonly avatarKey: AvatarKey;
  readonly avatarColor: MemberColor;
  /** Whether they are still in the household; only these count for fairness. */
  readonly active: boolean;
}

export interface MemberLogTotals {
  readonly memberId: string;
  readonly logCount: number;
  /** Everything those logs paid, the rescue bonus for a passed task included. */
  readonly points: number;
  /** The same points without the bonus — what fairness weighs (spec §3.1). */
  readonly effortPoints: number;
}

/** What a member earned by handing tasks on, dated when they paid for them. */
export interface MemberPassCredits {
  readonly memberId: string;
  readonly count: number;
  readonly effort: number;
}

export interface ChoreMemberTotals {
  readonly choreId: string;
  readonly name: string;
  readonly iconKey: IconKey;
  /** Set for catalog chores, whose `name` is the translation key (spec §3.1). */
  readonly catalogKey: string | null;
  readonly memberId: string;
  readonly count: number;
  readonly points: number;
}

export interface BucketMemberTotals {
  readonly bucketStart: LocalDate;
  readonly memberId: string;
  readonly count: number;
  readonly points: number;
}

export interface StatsTotals {
  readonly logCount: number;
  readonly points: number;
  /** Local dates inside the window on which anything at all was logged. */
  readonly activeDays: number;
}

/** One log of one chore, newest first — exactly what `currentStreak` reads. */
export interface ChoreStreakLog {
  readonly choreId: string;
  readonly memberId: string;
}

export interface StatsRepository {
  /** Every membership the household ever had, oldest first. */
  listMembers(householdId: string): Promise<StatsMemberRow[]>;
  memberTotals(window: StatsWindow): Promise<MemberLogTotals[]>;
  passCredits(window: StatsWindow): Promise<MemberPassCredits[]>;
  choreTotals(window: StatsWindow): Promise<ChoreMemberTotals[]>;
  bucketTotals(window: StatsWindow, bucket: StatsBucket): Promise<BucketMemberTotals[]>;
  totals(window: StatsWindow): Promise<StatsTotals>;
  /**
   * The `limit` most recent active logs of every unarchived chore, chore by
   * chore and newest first. A streak is the run at the head of that list, so it
   * is deliberately not clipped to the period.
   */
  recentLogsByChore(householdId: string, limit: number): Promise<ChoreStreakLog[]>;
}
