import { and, desc, eq, lt, or, sql } from 'drizzle-orm';
import { chore, choreLog, pointsEntry, task } from '../../platform/db/schema.js';
import type { Database } from '../../platform/db/types.js';
import type {
  LedgerEntry,
  LedgerPage,
  LedgerQuery,
  NewPointsEntry,
  PointsEntryRecord,
  PointsRepository,
} from '../application/ports.js';

function first<T>(rows: T[]): T | null {
  return rows[0] ?? null;
}

function required<T>(row: T | null, what: string): T {
  if (row === null) throw new Error(`Expected ${what} to exist`);
  return row;
}

/** Ledger order: newest first, with the id breaking ties written in one instant. */
function olderThan(anchor: { createdAt: Date; id: string }) {
  return or(
    lt(pointsEntry.createdAt, anchor.createdAt),
    and(eq(pointsEntry.createdAt, anchor.createdAt), lt(pointsEntry.id, anchor.id)),
  );
}

export function createPointsRepository(db: Database): PointsRepository {
  return {
    async insert(values: NewPointsEntry): Promise<PointsEntryRecord> {
      const rows = await db.insert(pointsEntry).values(values).returning();
      return required(first(rows), 'the inserted points entry');
    },

    async balanceOf(memberId) {
      const rows = await db
        .select({
          balance: sql<number>`coalesce(sum(${pointsEntry.delta}), 0)`.mapWith(Number),
        })
        .from(pointsEntry)
        .where(eq(pointsEntry.memberId, memberId));
      return first(rows)?.balance ?? 0;
    },

    async listForMember(query: LedgerQuery): Promise<LedgerPage> {
      const anchor =
        query.cursor == null
          ? null
          : first(
              await db
                .select({ id: pointsEntry.id, createdAt: pointsEntry.createdAt })
                .from(pointsEntry)
                .where(eq(pointsEntry.id, query.cursor))
                .limit(1),
            );

      const entries: LedgerEntry[] = await db
        .select({
          id: pointsEntry.id,
          householdId: pointsEntry.householdId,
          memberId: pointsEntry.memberId,
          delta: pointsEntry.delta,
          reason: pointsEntry.reason,
          refId: pointsEntry.refId,
          createdAt: pointsEntry.createdAt,
          choreId: chore.id,
          choreName: chore.name,
          choreIconKey: chore.iconKey,
        })
        .from(pointsEntry)
        // `refId` names a log for earned points and a task for a spent pass, so
        // both are tried and whichever matched supplies the chore.
        .leftJoin(choreLog, eq(choreLog.id, pointsEntry.refId))
        .leftJoin(task, eq(task.id, pointsEntry.refId))
        .leftJoin(chore, eq(chore.id, sql`coalesce(${choreLog.choreId}, ${task.choreId})`))
        .where(
          and(
            eq(pointsEntry.householdId, query.householdId),
            eq(pointsEntry.memberId, query.memberId),
            anchor === null ? undefined : olderThan(anchor),
          ),
        )
        .orderBy(desc(pointsEntry.createdAt), desc(pointsEntry.id))
        .limit(query.limit);

      const last = entries.at(-1);
      return {
        entries,
        nextCursor: entries.length < query.limit || last === undefined ? null : last.id,
      };
    },
  };
}
