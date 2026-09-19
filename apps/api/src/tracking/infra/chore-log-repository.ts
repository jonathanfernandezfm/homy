import { and, asc, desc, eq, gte, isNull, lt, lte, or } from 'drizzle-orm';
import { choreLog } from '../../platform/db/schema.js';
import type { Database } from '../../platform/db/types.js';
import type {
  ChoreLogRecord,
  ChoreLogRepository,
  LastLog,
  NewChoreLog,
} from '../application/ports.js';

function first<T>(rows: T[]): T | null {
  return rows[0] ?? null;
}

function required<T>(row: T | null, what: string): T {
  if (row === null) throw new Error(`Expected ${what} to exist`);
  return row;
}

export function createChoreLogRepository(db: Database): ChoreLogRepository {
  return {
    async insert(values: NewChoreLog): Promise<ChoreLogRecord> {
      const rows = await db.insert(choreLog).values(values).returning();
      return required(first(rows), 'the inserted chore log');
    },

    async findById(id) {
      return first(await db.select().from(choreLog).where(eq(choreLog.id, id)).limit(1));
    },

    async lockById(id) {
      return first(
        await db.select().from(choreLog).where(eq(choreLog.id, id)).limit(1).for('update'),
      );
    },

    async findActiveNear(choreId, memberId, doneAt, windowMs) {
      return first(
        await db
          .select()
          .from(choreLog)
          .where(
            and(
              eq(choreLog.choreId, choreId),
              eq(choreLog.memberId, memberId),
              isNull(choreLog.undoneAt),
              gte(choreLog.doneAt, new Date(doneAt.getTime() - windowMs)),
              lte(choreLog.doneAt, new Date(doneAt.getTime() + windowMs)),
            ),
          )
          .orderBy(desc(choreLog.doneAt), desc(choreLog.id))
          .limit(1),
      );
    },

    async findLatestCreated(choreId) {
      return first(
        await db
          .select()
          .from(choreLog)
          .where(and(eq(choreLog.choreId, choreId), isNull(choreLog.undoneAt)))
          .orderBy(desc(choreLog.createdAt), desc(choreLog.id))
          .limit(1),
      );
    },

    async findPreviousCreated(choreId, before) {
      return first(
        await db
          .select()
          .from(choreLog)
          .where(
            and(
              eq(choreLog.choreId, choreId),
              // The same write order `findLatestCreated` reads, stepped back one:
              // the id breaks the tie between logs written in the same instant.
              or(
                lt(choreLog.createdAt, before.createdAt),
                and(eq(choreLog.createdAt, before.createdAt), lt(choreLog.id, before.id)),
              ),
            ),
          )
          .orderBy(desc(choreLog.createdAt), desc(choreLog.id))
          .limit(1),
      );
    },

    async listRecentByChore(choreId, limit) {
      return db
        .select()
        .from(choreLog)
        .where(and(eq(choreLog.choreId, choreId), isNull(choreLog.undoneAt)))
        .orderBy(desc(choreLog.doneAt), desc(choreLog.id))
        .limit(limit);
    },

    async listLastByHousehold(householdId): Promise<LastLog[]> {
      // One row per chore: `distinct on` keeps the first row of each group, and
      // the ordering below makes that the newest log.
      return db
        .selectDistinctOn([choreLog.choreId], {
          id: choreLog.id,
          choreId: choreLog.choreId,
          memberId: choreLog.memberId,
          doneAt: choreLog.doneAt,
        })
        .from(choreLog)
        .where(and(eq(choreLog.householdId, householdId), isNull(choreLog.undoneAt)))
        .orderBy(asc(choreLog.choreId), desc(choreLog.doneAt), desc(choreLog.id));
    },

    async markUndone(id, undoneAt) {
      // `undone_at is null` is the guard, not an optimisation: two undos that
      // both read the log before either wrote must not both compensate it.
      return first(
        await db
          .update(choreLog)
          .set({ undoneAt })
          .where(and(eq(choreLog.id, id), isNull(choreLog.undoneAt)))
          .returning(),
      );
    },
  };
}
