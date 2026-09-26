import type { LocalDate, LocalTime } from '@homy/domain';
import type { TaskStatus } from '../../platform/db/schema.js';

export interface TaskRecord {
  readonly id: string;
  readonly householdId: string;
  readonly choreId: string;
  readonly dueOn: LocalDate;
  /**
   * The slot this task was due on before a plan first pulled it into a day;
   * `null` when no plan ever moved it. Its completion covers that slot.
   */
  readonly scheduledDueOn: LocalDate | null;
  /** `null` means anyone in the household may close it. */
  readonly assigneeId: string | null;
  readonly status: TaskStatus;
  readonly passedFromId: string | null;
  readonly passCost: number | null;
  readonly completedLogId: string | null;
  readonly lastRemindedOn: LocalDate | null;
  readonly createdAt: Date;
}

export interface NewTask {
  readonly id: string;
  readonly householdId: string;
  readonly choreId: string;
  readonly dueOn: LocalDate;
  /** The slot this task still covers when it was planned away from it; none by default. */
  readonly scheduledDueOn?: LocalDate | null;
  readonly assigneeId: string | null;
  readonly createdAt: Date;
}

export interface PassPatch {
  readonly assigneeId: string;
  readonly passedFromId: string;
  readonly passCost: number;
}

/** What planning a day changes on an open task: when, for whom, and which slot it still covers. */
export interface PlanPatch {
  readonly dueOn: LocalDate;
  readonly assigneeId: string;
  readonly scheduledDueOn: LocalDate | null;
}

/**
 * One open task with everything a reminder decision needs, so the tick asks the
 * database once rather than once per household: the zone the dates are read in,
 * the time of day the household nudges at, and the chore's own override.
 */
export interface ReminderCandidate {
  readonly taskId: string;
  readonly householdId: string;
  readonly choreId: string;
  readonly dueOn: LocalDate;
  readonly assigneeId: string | null;
  readonly lastRemindedOn: LocalDate | null;
  readonly timezone: string;
  readonly reminderTime: LocalTime;
  readonly choreName: string;
  readonly choreCatalogKey: string | null;
}

export interface TaskRepository {
  insert(task: NewTask): Promise<TaskRecord>;
  findById(id: string): Promise<TaskRecord | null>;
  findOpenByChore(choreId: string): Promise<TaskRecord | null>;
  /**
   * Reads the task and holds its row until the transaction ends, so two people
   * passing the same task at the same moment cannot both win.
   */
  lockById(id: string): Promise<TaskRecord | null>;
  /** Open tasks of a household, earliest due date first. */
  listOpen(householdId: string): Promise<TaskRecord[]>;
  complete(id: string, completedLogId: string): Promise<TaskRecord | null>;
  /** Puts a completed task back in play after its log was undone. */
  reopen(id: string): Promise<TaskRecord | null>;
  pass(id: string, patch: PassPatch): Promise<TaskRecord | null>;
  /** Moves and reassigns a task that is still open; `null` when it is not. */
  plan(id: string, patch: PlanPatch): Promise<TaskRecord | null>;
  deleteById(id: string): Promise<void>;
  deleteOpenByChore(choreId: string): Promise<void>;
  /** Every open task of every household whose chore is still active. */
  listOpenForReminders(): Promise<ReminderCandidate[]>;
  /**
   * Claims today's reminder for a task, and reports whether it got it.
   *
   * One guarded statement rather than a read and a write: two ticks running at
   * once both see the task as remindable, and exactly one of them changes the
   * row. `false` means somebody else is already sending it — which is why the
   * claim is taken *before* the notification, never after. It takes only the
   * task's own row lock, last in the global order, so it cannot deadlock with a
   * log or a pass holding the chore (spec §9).
   */
  claimReminder(id: string, on: LocalDate): Promise<boolean>;
}
