export interface StreakLog {
  readonly memberId: string;
}

export interface Streak {
  readonly memberId: string;
  readonly length: number;
}

/**
 * How many of the most recent logs of one chore were made by the same member.
 * `logsNewestFirst` must already be filtered to a single chore and exclude
 * undone logs.
 */
export function currentStreak(logsNewestFirst: readonly StreakLog[]): Streak | null {
  const newest = logsNewestFirst[0];
  if (newest === undefined) return null;
  let length = 1;
  while (logsNewestFirst[length]?.memberId === newest.memberId) length += 1;
  return { memberId: newest.memberId, length };
}

export interface NudgeInput {
  readonly streakLength: number;
  readonly threshold: number;
  readonly memberCount: number;
}

/**
 * A streak nudge replaces the plain activity notification when a run reaches the
 * household threshold, and then again at every multiple of it.
 */
export function shouldNudge({ streakLength, threshold, memberCount }: NudgeInput): boolean {
  if (threshold < 1 || memberCount < 2) return false;
  return streakLength >= threshold && streakLength % threshold === 0;
}
