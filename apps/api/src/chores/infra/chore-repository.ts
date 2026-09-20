import { and, asc, desc, eq, isNotNull, isNull, max, notExists } from 'drizzle-orm';
import { chore, task } from '../../platform/db/schema.js';
import type { Database } from '../../platform/db/types.js';
import type { ChorePatch, ChoreRecord, ChoreRepository, NewChore } from '../application/ports.js';
import { createChoreSeeder } from './chore-seeder.js';

function first<T>(rows: T[]): T | null {
  return rows[0] ?? null;
}

function required<T>(row: T | null, what: string): T {
  if (row === null) throw new Error(`Expected ${what} to exist`);
  return row;
}

export function createChoreRepository(db: Database): ChoreRepository {
  return {
    ...createChoreSeeder(db),

    async insert(values: NewChore): Promise<ChoreRecord> {
      const rows = await db.insert(chore).values(values).returning();
      return required(first(rows), 'the inserted chore');
    },

    async findById(id) {
      return first(await db.select().from(chore).where(eq(chore.id, id)).limit(1));
    },

    async lockById(id) {
      return first(await db.select().from(chore).where(eq(chore.id, id)).limit(1).for('update'));
    },

    async findByQrToken(qrToken) {
      return first(await db.select().from(chore).where(eq(chore.qrToken, qrToken)).limit(1));
    },

    async listActive(householdId) {
      return db
        .select()
        .from(chore)
        .where(and(eq(chore.householdId, householdId), isNull(chore.archivedAt)))
        .orderBy(desc(chore.isFavorite), asc(chore.sortOrder), asc(chore.id));
    },

    async listArchived(householdId) {
      return db
        .select()
        .from(chore)
        .where(and(eq(chore.householdId, householdId), isNotNull(chore.archivedAt)))
        .orderBy(desc(chore.archivedAt), asc(chore.id));
    },

    async listRecurringWithoutOpenTask() {
      return db
        .select()
        .from(chore)
        .where(
          and(
            isNull(chore.archivedAt),
            isNotNull(chore.recurrence),
            notExists(
              db
                .select({ one: task.id })
                .from(task)
                .where(and(eq(task.choreId, chore.id), eq(task.status, 'open'))),
            ),
          ),
        )
        .orderBy(asc(chore.id));
    },

    async update(id, patch: ChorePatch) {
      if (Object.keys(patch).length === 0) return this.findById(id);
      const rows = await db.update(chore).set(patch).where(eq(chore.id, id)).returning();
      return first(rows);
    },

    async maxSortOrder(householdId) {
      const rows = await db
        .select({ value: max(chore.sortOrder) })
        .from(chore)
        .where(eq(chore.householdId, householdId));
      return first(rows)?.value ?? -1;
    },
  };
}
