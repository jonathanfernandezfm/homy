import type {
  AvatarKey,
  FairnessLabel,
  IconKey,
  LocalDate,
  MemberColor,
  MemberShare,
} from '@homy/domain';
import { addDays, currentStreak, diffDays, fairness, partsOf, startOfIsoWeek } from '@homy/domain';
import type { AppDeps } from '../../platform/deps.js';
import { badRequest, notFound } from '../../platform/errors.js';
import type {
  BucketMemberTotals,
  ChoreMemberTotals,
  ChoreStreakLog,
  MemberLogTotals,
  MemberPassCredits,
  StatsBucket,
  StatsMemberRow,
  StatsWindow,
} from './ports.js';

/** Longest period the summary will read, inclusive of both ends. */
export const MAX_PERIOD_DAYS = 366;
/**
 * The calendar this API answers for. `LocalDate` reaches to year 9999, but a
 * period ending there would ask the series to step off the end of the calendar
 * mid-loop — a 500 anybody with a valid date could ask for. Both ends are
 * inclusive, and no household has chores outside them.
 */
export const MIN_PERIOD_YEAR = 2000;
export const MAX_PERIOD_YEAR = 2100;
/** Up to this many days the series is cut into days; beyond it, into ISO weeks. */
export const DAILY_BUCKET_MAX_DAYS = 31;
/**
 * How far back a streak is read per chore. A run longer than this is possible
 * but would need a hundred consecutive logs by one person, and reading more
 * would cost every summary something it never uses.
 */
const STREAK_SCAN_LIMIT = 100;

const DAYS_PER_WEEK = 7;

export interface StatsPeriod {
  readonly from: LocalDate;
  readonly to: LocalDate;
  readonly bucket: StatsBucket;
}

export interface PassCreditSummary {
  readonly count: number;
  readonly effort: number;
}

export interface StatsMember {
  readonly memberId: string;
  readonly name: string;
  readonly avatarKey: AvatarKey;
  readonly avatarColor: MemberColor;
  /** Whether they are still in the household. Only these count for fairness. */
  readonly active: boolean;
  readonly logCount: number;
  /** Points those logs earned, the rescue bonus for a passed task included. */
  readonly points: number;
  readonly passCredits: PassCreditSummary;
  /** `points` without the rescue bonus, plus the credit for passes (spec §3.1). */
  readonly effort: number;
}

export interface StatsFairness {
  readonly balanceScore: number | null;
  readonly label: FairnessLabel | null;
  readonly shares: readonly MemberShare[];
}

export interface MemberCount {
  readonly memberId: string;
  readonly count: number;
  readonly points: number;
}

export interface ChoreStats {
  readonly choreId: string;
  readonly name: string;
  readonly iconKey: IconKey;
  /** Set for catalog chores, whose `name` is the translation key (spec §3.1). */
  readonly catalogKey: string | null;
  readonly total: number;
  readonly byMember: readonly MemberCount[];
}

export interface SeriesBucket {
  readonly bucketStart: LocalDate;
  readonly byMember: readonly MemberCount[];
}

export interface ChoreStreak {
  readonly choreId: string;
  readonly memberId: string;
  readonly length: number;
}

export interface StatsSummaryTotals {
  readonly logCount: number;
  readonly points: number;
  readonly activeDays: number;
}

export interface StatsSummary {
  readonly period: StatsPeriod;
  readonly members: readonly StatsMember[];
  readonly fairness: StatsFairness;
  readonly byChore: readonly ChoreStats[];
  readonly series: readonly SeriesBucket[];
  readonly streaks: readonly ChoreStreak[];
  readonly totals: StatsSummaryTotals;
}

export interface SummarizeStatsInput {
  readonly householdId: string;
  /** Local dates in the household's zone; both ends are inclusive. */
  readonly from: LocalDate;
  readonly to: LocalDate;
}

/** A run of two is already a habit worth showing; a run of one is just a log. */
const MIN_STREAK_LENGTH = 2;

function bucketFor(spanDays: number): StatsBucket {
  return spanDays <= DAILY_BUCKET_MAX_DAYS ? 'day' : 'week';
}

function withinSupportedYears(date: LocalDate): boolean {
  const { year } = partsOf(date);
  return year >= MIN_PERIOD_YEAR && year <= MAX_PERIOD_YEAR;
}

/** Every bucket the period covers, empty ones included, oldest first. */
function bucketStarts(from: LocalDate, to: LocalDate, bucket: StatsBucket): LocalDate[] {
  const step = bucket === 'day' ? 1 : DAYS_PER_WEEK;
  // A weekly series starts on the Monday of the week `from` falls in, so a log
  // on the Tuesday and one on the Sunday land in the same bucket.
  let cursor = bucket === 'day' ? from : startOfIsoWeek(from);
  const last = bucket === 'day' ? to : startOfIsoWeek(to);
  const starts: LocalDate[] = [];
  // Stops *on* the last bucket instead of stepping one past it to find out it
  // has finished: `addDays` refuses to leave the calendar, and the day after
  // the last one is not a day this series ever needs.
  while (cursor < last) {
    starts.push(cursor);
    cursor = addDays(cursor, step);
  }
  if (cursor <= last) starts.push(cursor);
  return starts;
}

function byCountDesc(a: MemberCount, b: MemberCount): number {
  if (b.count !== a.count) return b.count - a.count;
  if (b.points !== a.points) return b.points - a.points;
  return a.memberId < b.memberId ? -1 : 1;
}

/** Groups the ranked logs chore by chore, keeping the newest-first order. */
function streaksOf(logs: readonly ChoreStreakLog[]): ChoreStreak[] {
  const byChore = new Map<string, ChoreStreakLog[]>();
  for (const log of logs) {
    const bucket = byChore.get(log.choreId);
    if (bucket === undefined) byChore.set(log.choreId, [log]);
    else bucket.push(log);
  }

  const streaks: ChoreStreak[] = [];
  for (const [choreId, choreLogs] of byChore) {
    const streak = currentStreak(choreLogs);
    if (streak !== null && streak.length >= MIN_STREAK_LENGTH) {
      streaks.push({ choreId, memberId: streak.memberId, length: streak.length });
    }
  }

  return streaks.sort((a, b) => {
    if (b.length !== a.length) return b.length - a.length;
    return a.choreId < b.choreId ? -1 : 1;
  });
}

/**
 * Everything the stats screen draws, for one household and one period.
 *
 * Read-only and lock-free: seven grouped queries, every one of them filtered by
 * the `householdId` the membership middleware already proved, and every one of
 * them bucketed in the household's own zone rather than the server's.
 */
export async function summarizeStats(
  deps: AppDeps,
  input: SummarizeStatsInput,
): Promise<StatsSummary> {
  const spanDays = diffDays(input.from, input.to) + 1;
  // One refusal for all three mistakes: a period that runs backwards, one
  // nobody would ever draw and one outside the calendar this API reads are the
  // same "that is not a period this API answers".
  if (spanDays < 1 || spanDays > MAX_PERIOD_DAYS) throw badRequest('invalid_period');
  if (!withinSupportedYears(input.from) || !withinSupportedYears(input.to)) {
    throw badRequest('invalid_period');
  }

  const household = await deps.repos.households.findById(input.householdId);
  if (household === null) throw notFound('household_not_found');

  const bucket = bucketFor(spanDays);
  const window: StatsWindow = {
    householdId: input.householdId,
    timezone: household.timezone,
    from: input.from,
    to: input.to,
  };

  const stats = deps.repos.stats;
  const [memberRows, memberTotals, passCredits, choreTotals, bucketTotals, totals, recentLogs] =
    await Promise.all([
      stats.listMembers(input.householdId),
      stats.memberTotals(window),
      stats.passCredits(window),
      stats.choreTotals(window),
      stats.bucketTotals(window, bucket),
      stats.totals(window),
      stats.recentLogsByChore(input.householdId, STREAK_SCAN_LIMIT),
    ]);

  const members = membersOf(memberRows, memberTotals, passCredits);
  return {
    period: { from: input.from, to: input.to, bucket },
    members,
    fairness: fairnessOf(members),
    byChore: choresOf(choreTotals),
    series: seriesOf(bucketStarts(input.from, input.to, bucket), bucketTotals),
    streaks: streaksOf(recentLogs),
    totals,
  };
}

/**
 * Everyone who is still here, plus everyone who did something while they were.
 * A member who left and did nothing in the period has nothing to say about it.
 */
function membersOf(
  rows: readonly StatsMemberRow[],
  totals: readonly MemberLogTotals[],
  credits: readonly MemberPassCredits[],
): StatsMember[] {
  const totalsByMember = new Map(totals.map((entry) => [entry.memberId, entry]));
  const creditsByMember = new Map(credits.map((entry) => [entry.memberId, entry]));

  return rows.flatMap((row) => {
    const logged = totalsByMember.get(row.memberId);
    const credit = creditsByMember.get(row.memberId);
    const passCredits: PassCreditSummary = {
      count: credit?.count ?? 0,
      effort: credit?.effort ?? 0,
    };
    const active = row.active;
    if (!active && logged === undefined && credit === undefined) return [];

    return [
      {
        memberId: row.memberId,
        name: row.name,
        avatarKey: row.avatarKey,
        avatarColor: row.avatarColor,
        active,
        logCount: logged?.logCount ?? 0,
        points: logged?.points ?? 0,
        passCredits,
        effort: (logged?.effortPoints ?? 0) + passCredits.effort,
      },
    ];
  });
}

function fairnessOf(members: readonly StatsMember[]): StatsFairness {
  // Only the people who are still here: a household of two cannot be "out of
  // balance" with somebody who moved out last month.
  const present = members.filter((member) => member.active);
  const result = fairness(
    present.map((member) => ({ memberId: member.memberId, effort: member.effort })),
  );
  return { balanceScore: result.balanceScore, label: result.label, shares: result.shares };
}

function choresOf(rows: readonly ChoreMemberTotals[]): ChoreStats[] {
  const byChore = new Map<string, { row: ChoreMemberTotals; members: MemberCount[] }>();
  for (const row of rows) {
    const entry = byChore.get(row.choreId);
    const count: MemberCount = { memberId: row.memberId, count: row.count, points: row.points };
    if (entry === undefined) byChore.set(row.choreId, { row, members: [count] });
    else entry.members.push(count);
  }

  return [...byChore.values()]
    .map(({ row, members }) => ({
      choreId: row.choreId,
      name: row.name,
      iconKey: row.iconKey,
      catalogKey: row.catalogKey,
      total: members.reduce((sum, member) => sum + member.count, 0),
      byMember: members.sort(byCountDesc),
    }))
    .sort((a, b) => {
      if (b.total !== a.total) return b.total - a.total;
      return a.choreId < b.choreId ? -1 : 1;
    });
}

function seriesOf(
  starts: readonly LocalDate[],
  rows: readonly BucketMemberTotals[],
): SeriesBucket[] {
  const byBucket = new Map<string, MemberCount[]>();
  for (const row of rows) {
    const bucket = byBucket.get(row.bucketStart);
    const count: MemberCount = { memberId: row.memberId, count: row.count, points: row.points };
    if (bucket === undefined) byBucket.set(row.bucketStart, [count]);
    else bucket.push(count);
  }

  // Every bucket of the range, whether anything happened in it or not: a chart
  // with holes in it is a chart that lies about the shape of a month.
  return starts.map((bucketStart) => ({
    bucketStart,
    byMember: (byBucket.get(bucketStart) ?? []).sort(byCountDesc),
  }));
}
