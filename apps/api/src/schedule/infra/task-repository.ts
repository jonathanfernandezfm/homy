import { and, asc, eq, isNull, ne, or, sql } from 'drizzle-orm';
import { chore, household, task } from '../../platform/db/schema.js';
import type { Database } from '../../platform/db/types.js';
import type {
  NewTask,
  PassPatch,
  PlanPatch,
  ReminderCandidate,
  TaskRecord,
  TaskRepository,
} from '../application/ports.js';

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

    async plan(id, patch: PlanPatch) {
      return first(
        await db
          .update(task)
          .set(patch)
          .where(and(eq(task.id, id), eq(task.status, 'open')))
          .returning(),
      );
    },

    async deleteById(id) {
      await db.delete(task).where(eq(task.id, id));
    },

    async deleteOpenByChore(choreId) {
      await db.delete(task).where(and(eq(task.choreId, choreId), eq(task.status, 'open')));
    },

    async listOpenForReminders(): Promise<ReminderCandidate[]> {
      return db
        .select({
          taskId: task.id,
          householdId: task.householdId,
          choreId: task.choreId,
          dueOn: task.dueOn,
          assigneeId: task.assigneeId,
          lastRemindedOn: task.lastRemindedOn,
          timezone: household.timezone,
          // A chore may nudge at its own hour; otherwise the household's.
          reminderTime: sql<string>`coalesce(${chore.reminderTime}, ${household.defaultReminderTime})`,
          choreName: chore.name,
          choreCatalogKey: chore.catalogKey,
        })
        .from(task)
        .innerJoin(chore, eq(chore.id, task.choreId))
        .innerJoin(household, eq(household.id, task.householdId))
        .where(and(eq(task.status, 'open'), isNull(chore.archivedAt)))
        .orderBy(asc(task.dueOn), asc(task.id));
    },

    async claimReminder(id, on) {
      // `is distinct from` rather than `<`: it is null the first time, and a
      // row already carrying today's date has been claimed by another tick.
      const rows = await db
        .update(task)
        .set({ lastRemindedOn: on })
        .where(
          and(
            eq(task.id, id),
            eq(task.status, 'open'),
            or(isNull(task.lastRemindedOn), ne(task.lastRemindedOn, on)),
          ),
        )
        .returning({ id: task.id });
      return rows.length > 0;
    },
  };
}
