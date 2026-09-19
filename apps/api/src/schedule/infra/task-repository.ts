import { and, asc, eq } from 'drizzle-orm';
import { task } from '../../platform/db/schema.js';
import type { Database } from '../../platform/db/types.js';
import type { NewTask, PassPatch, TaskRecord, TaskRepository } from '../application/ports.js';

function first<T>(rows: T[]): T | null {
  return rows[0] ?? null;
}

function required<T>(row: T | null, what: string): T {
  if (row === null) throw new Error(`Expected ${what} to exist`);
  return row;
}

export function createTaskRepository(db: Database): TaskRepository {
  return {
    async insert(values: NewTask): Promise<TaskRecord> {
      const rows = await db.insert(task).values(values).returning();
      return required(first(rows), 'the inserted task');
    },

    async findById(id) {
      return first(await db.select().from(task).where(eq(task.id, id)).limit(1));
    },

    async findOpenByChore(choreId) {
      return first(
        await db
          .select()
          .from(task)
          .where(and(eq(task.choreId, choreId), eq(task.status, 'open')))
          .limit(1),
      );
    },

    async lockById(id) {
      return first(await db.select().from(task).where(eq(task.id, id)).limit(1).for('update'));
    },

    async listOpen(householdId) {
      return db
        .select()
        .from(task)
        .where(and(eq(task.householdId, householdId), eq(task.status, 'open')))
        .orderBy(asc(task.dueOn), asc(task.id));
    },

    async complete(id, completedLogId) {
      return first(
        await db
          .update(task)
          .set({ status: 'done', completedLogId })
          .where(eq(task.id, id))
          .returning(),
      );
    },

    async reopen(id) {
      return first(
        await db
          .update(task)
          .set({ status: 'open', completedLogId: null })
          .where(eq(task.id, id))
          .returning(),
      );
    },

    async pass(id, patch: PassPatch) {
      return first(await db.update(task).set(patch).where(eq(task.id, id)).returning());
    },

    async deleteById(id) {
      await db.delete(task).where(eq(task.id, id));
    },

    async deleteOpenByChore(choreId) {
      await db.delete(task).where(and(eq(task.choreId, choreId), eq(task.status, 'open')));
    },
  };
}
