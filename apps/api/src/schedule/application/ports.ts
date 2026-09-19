import type { LocalDate } from '@homy/domain';
import type { TaskStatus } from '../../platform/db/schema.js';

export interface TaskRecord {
  readonly id: string;
  readonly householdId: string;
  readonly choreId: string;
  readonly dueOn: LocalDate;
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
  readonly assigneeId: string | null;
  readonly createdAt: Date;
}

export interface PassPatch {
  readonly assigneeId: string;
  readonly passedFromId: string;
  readonly passCost: number;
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
  deleteById(id: string): Promise<void>;
  deleteOpenByChore(choreId: string): Promise<void>;
}
