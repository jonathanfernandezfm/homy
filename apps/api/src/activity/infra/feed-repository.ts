import { and, desc, eq, isNull, lt, or } from 'drizzle-orm';
import { chore, choreLog, membership, pointsEntry, task, user } from '../../platform/db/schema.js';
import type { Database } from '../../platform/db/types.js';
import type {
  FeedAnchor,
  FeedLogRow,
  FeedMember,
  FeedPassRow,
  FeedQuery,
  FeedRepository,
} from '../application/ports.js';

function first<T>(rows: T[]): T | null {
  return rows[0] ?? null;
}

/**
 * Feed order: newest first, with the id breaking ties between rows written in
 * one instant, so a page boundary never repeats or skips an entry.
 */
function olderThan(
  occurredAt: typeof choreLog.doneAt | typeof pointsEntry.createdAt,
  id: typeof choreLog.id | typeof pointsEntry.id,
  anchor: FeedAnchor | null,
) {
  if (anchor === null) return undefined;
  return or(
    lt(occurredAt, anchor.occurredAt),
    and(eq(occurredAt, anchor.occurredAt), lt(id, anchor.id)),
  );
}

const choreColumns = {
  choreId: chore.id,
  choreName: chore.name,
  choreIconKey: chore.iconKey,
  choreCatalogKey: chore.catalogKey,
};

export function createFeedRepository(db: Database): FeedRepository {
  return {
    async listMembers(householdId): Promise<FeedMember[]> {
      // Members who left are included on purpose: their logs are still part of
      // the household's history and must not lose their name.
      return db
        .select({
          id: membership.id,
          name: user.name,
          avatarKey: user.avatarKey,
          avatarColor: user.avatarColor,
          leftAt: membership.leftAt,
        })
        .from(membership)
        .innerJoin(user, eq(user.id, membership.userId))
        .where(eq(membership.householdId, householdId));
    },

    async listLogs(query: FeedQuery): Promise<FeedLogRow[]> {
      return db
        .select({
          id: choreLog.id,
          occurredAt: choreLog.doneAt,
          createdAt: choreLog.createdAt,
          memberId: choreLog.memberId,
          points: choreLog.points,
          passBonus: choreLog.passBonus,
          source: choreLog.source,
          ...choreColumns,
        })
        .from(choreLog)
        .innerJoin(chore, eq(chore.id, choreLog.choreId))
        .where(
          and(
            eq(choreLog.householdId, query.householdId),
            isNull(choreLog.undoneAt),
            olderThan(choreLog.doneAt, choreLog.id, query.before),
          ),
        )
        .orderBy(desc(choreLog.doneAt), desc(choreLog.id))
        .limit(query.limit);
    },

    async listPasses(query: FeedQuery): Promise<FeedPassRow[]> {
      // A pass leaves no row of its own: the entry that paid for it is the only
      // record of when it happened, and `refId` names the task it bought.
      return db
        .select({
          id: pointsEntry.id,
          occurredAt: pointsEntry.createdAt,
          taskId: task.id,
          dueOn: task.dueOn,
          cost: task.passCost,
          fromMemberId: pointsEntry.memberId,
          toMemberId: task.assigneeId,
          ...choreColumns,
        })
        .from(pointsEntry)
        .innerJoin(task, eq(task.id, pointsEntry.refId))
        .innerJoin(chore, eq(chore.id, task.choreId))
        .where(
          and(
            eq(pointsEntry.householdId, query.householdId),
            eq(pointsEntry.reason, 'pass_spent'),
            olderThan(pointsEntry.createdAt, pointsEntry.id, query.before),
          ),
        )
        .orderBy(desc(pointsEntry.createdAt), desc(pointsEntry.id))
        .limit(query.limit)
        .then((rows) => rows.map((row) => ({ ...row, cost: row.cost ?? 0 })));
    },

    async findAnchor(householdId, cursor): Promise<FeedAnchor | null> {
      const log = first(
        await db
          .select({ id: choreLog.id, occurredAt: choreLog.doneAt })
          .from(choreLog)
          .where(and(eq(choreLog.id, cursor), eq(choreLog.householdId, householdId)))
          .limit(1),
      );
      if (log !== null) return log;

      return first(
        await db
          .select({ id: pointsEntry.id, occurredAt: pointsEntry.createdAt })
          .from(pointsEntry)
          .where(
            and(
              eq(pointsEntry.id, cursor),
              eq(pointsEntry.householdId, householdId),
              eq(pointsEntry.reason, 'pass_spent'),
            ),
          )
          .limit(1),
      );
    },
  };
}
