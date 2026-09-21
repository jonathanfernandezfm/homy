import type { LocalDate } from '@hofy/domain';
import type { SQL } from 'drizzle-orm';
import { and, asc, eq, isNull, lte, sql } from 'drizzle-orm';
import { chore, choreLog, membership, pointsEntry, user } from '../../platform/db/schema.js';
import type { Database } from '../../platform/db/types.js';
import type {
  BucketMemberTotals,
  ChoreMemberTotals,
  ChoreStreakLog,
  MemberLogTotals,
  MemberPassCredits,
  StatsBucket,
  StatsMemberRow,
  StatsRepository,
  StatsTotals,
  StatsWindow,
} from '../application/ports.js';

type Instant = typeof choreLog.doneAt | typeof pointsEntry.createdAt;

/**
 * The calendar date an instant falls on in the household's zone.
 *
 * Every window and every bucket in this file goes through here rather than
 * through UTC or the server's zone: a chore done at 23:30 in Madrid belongs to
 * that day, whichever day it already is in Greenwich. `at time zone` also makes
 * a daylight-saving change a non-event, because Postgres resolves the offset
 * per instant out of the zone database.
 */
function zoned(column: Instant, timezone: string): SQL {
  return sql`((${column} at time zone ${timezone}::text)::date)`;
}

function withinWindow(column: Instant, window: StatsWindow): SQL {
  return sql`${zoned(column, window.timezone)} between ${window.from}::date and ${window.to}::date`;
}

/**
 * Dates come back as text on purpose: a bare `date` is parsed into a `Date` by
 * some drivers and into a string by others, and a local date must never take a
 * detour through an instant on its way out of the database.
 */
function asLocalDate(expression: SQL): SQL<LocalDate> {
  return sql<LocalDate>`(${expression})::text`;
}

function bucketExpr(window: StatsWindow, bucket: StatsBucket): SQL<LocalDate> {
  if (bucket === 'day') return asLocalDate(zoned(choreLog.doneAt, window.timezone));
  // `date_trunc('week', …)` is ISO: it lands on the Monday of that week.
  return asLocalDate(
    sql`date_trunc('week', (${choreLog.doneAt} at time zone ${window.timezone}::text))::date`,
  );
}

const countAll = sql<number>`count(*)`.mapWith(Number);

function sumOf(expression: SQL): SQL<number> {
  return sql<number>`coalesce(sum(${expression}), 0)`.mapWith(Number);
}

/** What a log paid its member, the rescue bonus for a passed task included. */
const loggedPoints = sql`${choreLog.points} + ${choreLog.passBonus}`;

/** Active logs of one household inside the window, the guard every query shares. */
function activeLogsIn(window: StatsWindow) {
  return and(
    eq(choreLog.householdId, window.householdId),
    isNull(choreLog.undoneAt),
    withinWindow(choreLog.doneAt, window),
  );
}

/**
 * Stats are read-only and take no row locks at all, so they never join the
 * global lock order (spec §9) and can never deadlock with a log or a pass.
 */
export function createStatsRepository(db: Database): StatsRepository {
  return {
    async listMembers(householdId): Promise<StatsMemberRow[]> {
      // Members who left are included: their logs are still the household's
      // history, and the summary must not lose their name.
      return db
        .select({
          memberId: membership.id,
          name: user.name,
          avatarKey: user.avatarKey,
          avatarColor: user.avatarColor,
          active: sql<boolean>`${membership.leftAt} is null`.mapWith(Boolean),
        })
        .from(membership)
        .innerJoin(user, eq(user.id, membership.userId))
        .where(eq(membership.householdId, householdId))
        .orderBy(asc(membership.joinedAt), asc(membership.id));
    },

    async memberTotals(window): Promise<MemberLogTotals[]> {
      return db
        .select({
          memberId: choreLog.memberId,
          logCount: countAll,
          points: sumOf(loggedPoints),
          effortPoints: sumOf(sql`${choreLog.points}`),
        })
        .from(choreLog)
        .where(activeLogsIn(window))
        .groupBy(choreLog.memberId);
    },

    async passCredits(window): Promise<MemberPassCredits[]> {
      // The `pass_spent` entry is the only durable record of a pass: the task it
      // bought can be reassigned, completed or deleted afterwards, and undoing
      // the eventual completion must not take the passer's credit away. The
      // cost is twice the chore's points by definition (spec §3.1), so the
      // effort it credits is half of what was spent.
      return db
        .select({
          memberId: pointsEntry.memberId,
          count: countAll,
          effort: sql<number>`coalesce(sum(-${pointsEntry.delta}) / 2, 0)`.mapWith(Number),
        })
        .from(pointsEntry)
        .where(
          and(
            eq(pointsEntry.householdId, window.householdId),
            eq(pointsEntry.reason, 'pass_spent'),
            withinWindow(pointsEntry.createdAt, window),
          ),
        )
        .groupBy(pointsEntry.memberId);
    },

    async choreTotals(window): Promise<ChoreMemberTotals[]> {
      // Archived chores are joined in deliberately: the work was done while the
      // chore still existed and belongs to the period it was done in.
      return db
        .select({
          choreId: chore.id,
          name: chore.name,
          iconKey: chore.iconKey,
          catalogKey: chore.catalogKey,
          memberId: choreLog.memberId,
          count: countAll,
          points: sumOf(loggedPoints),
        })
        .from(choreLog)
        .innerJoin(chore, eq(chore.id, choreLog.choreId))
        .where(and(activeLogsIn(window), eq(chore.householdId, window.householdId)))
        .groupBy(chore.id, chore.name, chore.iconKey, chore.catalogKey, choreLog.memberId);
    },

    async bucketTotals(window, bucket): Promise<BucketMemberTotals[]> {
      const start = bucketExpr(window, bucket);
      return (
        db
          .select({
            bucketStart: start,
            memberId: choreLog.memberId,
            count: countAll,
            points: sumOf(loggedPoints),
          })
          .from(choreLog)
          .where(activeLogsIn(window))
          // By output position, not by repeating the expression: the zone is a
          // bound parameter, and Postgres matches a grouping expression to a
          // selected one syntactically — `$6` is not `$1` even when both say
          // `Europe/Madrid`.
          .groupBy(sql`1`, sql`2`)
      );
    },

    async totals(window): Promise<StatsTotals> {
      const days = sql<number>`count(distinct ${zoned(choreLog.doneAt, window.timezone)})`;
      const rows = await db
        .select({
          logCount: countAll,
          points: sumOf(loggedPoints),
          activeDays: days.mapWith(Number),
        })
        .from(choreLog)
        .where(activeLogsIn(window));
      return rows[0] ?? { logCount: 0, points: 0, activeDays: 0 };
    },

    async recentLogsByChore(householdId, limit): Promise<ChoreStreakLog[]> {
      // One ranked pass over the household's logs rather than one query per
      // chore: the window function numbers each chore's logs newest first and
      // only the head of every run survives the outer filter.
      const ranked = db
        .select({
          choreId: choreLog.choreId,
          memberId: choreLog.memberId,
          position:
            sql<number>`row_number() over (partition by ${choreLog.choreId} order by ${choreLog.doneAt} desc, ${choreLog.id} desc)`.as(
              'position',
            ),
        })
        .from(choreLog)
        .innerJoin(chore, eq(chore.id, choreLog.choreId))
        .where(
          and(
            eq(choreLog.householdId, householdId),
            eq(chore.householdId, householdId),
            isNull(choreLog.undoneAt),
            isNull(chore.archivedAt),
          ),
        )
        .as('ranked');

      return db
        .select({ choreId: ranked.choreId, memberId: ranked.memberId })
        .from(ranked)
        .where(lte(ranked.position, limit))
        .orderBy(asc(ranked.choreId), asc(ranked.position));
    },
  };
}
