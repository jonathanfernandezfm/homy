import type { DonutInput, StackBucket, StackPart } from './chart-geometry';

/**
 * `stats.summary`, rearranged into the shapes the charts take.
 *
 * The API already does every piece of arithmetic that has a rule behind it —
 * effort, shares, the balance score, the buckets of the series, the streaks —
 * and none of it is redone here. What is left is ordering and pivoting: the
 * summary is organised by *question* ("who", "when", "which chore"), and a
 * stacked chart needs it organised by *bucket*, with every member in the same
 * order in every column so a colour does not wander up and down the stack.
 *
 * Declared structurally rather than imported from the API, like the feed's rows:
 * plain objects in the tests, the real answer checked against it at the call
 * site.
 */

export interface StatsPassCreditsShape {
  readonly count: number;
  readonly effort: number;
}

export interface StatsMemberShape {
  readonly memberId: string;
  readonly name: string;
  /** Only members who are still here count towards fairness. */
  readonly active: boolean;
  readonly logCount: number;
  readonly points: number;
  readonly passCredits: StatsPassCreditsShape;
  readonly effort: number;
}

export interface StatsShareShape {
  readonly memberId: string;
  readonly effort: number;
  readonly share: number;
}

export interface StatsMemberCountShape {
  readonly memberId: string;
  readonly count: number;
  readonly points: number;
}

export interface StatsSeriesBucketShape {
  readonly bucketStart: string;
  readonly byMember: readonly StatsMemberCountShape[];
}

export interface StatsChoreShape {
  readonly choreId: string;
  /** As stored (`chore.<catalogKey>`); the view translates it. */
  readonly name: string;
  readonly iconKey: string;
  readonly total: number;
  readonly byMember: readonly StatsMemberCountShape[];
}

export interface StatsStreakShape {
  readonly choreId: string;
  readonly memberId: string;
  readonly length: number;
}

/**
 * Members in the order every chart, legend and list on the screen uses them.
 *
 * Whoever carried the most comes first — the screen is a picture of the load,
 * and the load is what it is ordered by. People who have left sink to the
 * bottom: their work still counts in the history, but a household reading its
 * own week should not have to scroll past somebody who moved out.
 *
 * Name breaks a tie, and the id breaks that, so the order is total and stable:
 * two people on nine points each must not swap places between refetches and
 * take their colours with them.
 */
export function orderedMembers(members: readonly StatsMemberShape[]): readonly StatsMemberShape[] {
  return [...members].sort((a, b) => {
    if (a.active !== b.active) return a.active ? -1 : 1;
    if (b.effort !== a.effort) return b.effort - a.effort;
    if (b.logCount !== a.logCount) return b.logCount - a.logCount;
    const byName = a.name.localeCompare(b.name);
    if (byName !== 0) return byName;
    return a.memberId < b.memberId ? -1 : 1;
  });
}

/**
 * The series as stacked columns: one bucket per column, every member's slice in
 * the same order in every one of them.
 *
 * A member with nothing in a bucket still gets a part with a zero in it, and
 * the geometry drops it. Filtering here instead would make the stacking order
 * depend on who happened to be busy that day.
 */
export function seriesStacks(
  series: readonly StatsSeriesBucketShape[],
  members: readonly StatsMemberShape[],
): readonly StackBucket[] {
  return series.map((bucket) => {
    const byMember = new Map(bucket.byMember.map((entry) => [entry.memberId, entry.count]));
    const parts: StackPart[] = members.map((member) => ({
      key: member.memberId,
      value: byMember.get(member.memberId) ?? 0,
    }));
    return { key: bucket.bucketStart, parts };
  });
}

/** The tallest column, which is what the axis has to reach. */
export function seriesMaxTotal(series: readonly StatsSeriesBucketShape[]): number {
  let max = 0;
  for (const bucket of series) {
    const total = bucket.byMember.reduce((sum, entry) => sum + entry.count, 0);
    if (total > max) max = total;
  }
  return max;
}

export interface SeriesPeak {
  readonly bucketStart: string;
  readonly total: number;
}

/**
 * The busiest bucket, for the sentence that makes the chart readable without
 * seeing it. The earliest of equal ones, so the summary does not change wording
 * when a later day draws level.
 */
export function seriesPeak(series: readonly StatsSeriesBucketShape[]): SeriesPeak | null {
  let peak: SeriesPeak | null = null;
  for (const bucket of series) {
    const total = bucket.byMember.reduce((sum, entry) => sum + entry.count, 0);
    if (total > 0 && (peak === null || total > peak.total)) {
      peak = { bucketStart: bucket.bucketStart, total };
    }
  }
  return peak;
}

/** The donut's wedges: effort, active members only, in the screen's order. */
export function shareInputs(members: readonly StatsMemberShape[]): readonly DonutInput[] {
  return members
    .filter((member) => member.active)
    .map((member) => ({ key: member.memberId, value: member.effort }));
}

/** One member's share of the household's effort, 0–1; 0 when nobody did anything. */
export function shareOf(shares: readonly StatsShareShape[], memberId: string): number {
  return shares.find((entry) => entry.memberId === memberId)?.share ?? 0;
}

/** A share as whole per cent, for copy. Rounded, so a row of them may not total 100. */
export function sharePercent(share: number): number {
  return Number.isFinite(share) ? Math.round(share * 100) : 0;
}

export interface ChoreSplitPart {
  readonly memberId: string;
  readonly count: number;
}

/**
 * One chore's bar, split between the people who did it, in the screen's member
 * order — so the same person sits in the same place in every chore's bar.
 */
export function choreSplit(
  chore: StatsChoreShape,
  members: readonly StatsMemberShape[],
): readonly ChoreSplitPart[] {
  const byMember = new Map(chore.byMember.map((entry) => [entry.memberId, entry.count]));
  return members.map((member) => ({
    memberId: member.memberId,
    count: byMember.get(member.memberId) ?? 0,
  }));
}

export interface StreakRow {
  readonly choreId: string;
  readonly memberId: string;
  readonly length: number;
  /** As stored; the view translates it. `null` when the chore is unknown here. */
  readonly choreName: string | null;
  readonly choreIconKey: string | null;
  readonly memberName: string | null;
}

/**
 * Streaks with the chore and the person they belong to filled in.
 *
 * The API answers streaks by id, and reads them across the *whole* history
 * rather than the selected period, so a streak can name a chore that had nothing
 * logged inside the period and is therefore missing from `byChore`. Those rows
 * keep their numbers and lose their name rather than disappearing — a run of
 * five is a fact about the house either way.
 */
export function streakRows(
  streaks: readonly StatsStreakShape[],
  chores: readonly StatsChoreShape[],
  members: readonly StatsMemberShape[],
): readonly StreakRow[] {
  const choreById = new Map(chores.map((chore) => [chore.choreId, chore]));
  const memberById = new Map(members.map((member) => [member.memberId, member]));

  return streaks.map((streak) => {
    const chore = choreById.get(streak.choreId);
    return {
      choreId: streak.choreId,
      memberId: streak.memberId,
      length: streak.length,
      choreName: chore?.name ?? null,
      choreIconKey: chore?.iconKey ?? null,
      memberName: memberById.get(streak.memberId)?.name ?? null,
    };
  });
}
