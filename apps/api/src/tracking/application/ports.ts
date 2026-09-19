import type { LogSource } from '@homy/domain';

export interface ChoreLogRecord {
  readonly id: string;
  readonly householdId: string;
  readonly choreId: string;
  readonly memberId: string;
  readonly doneAt: Date;
  readonly source: LogSource;
  readonly taskId: string | null;
  readonly points: number;
  readonly passBonus: number;
  readonly undoneAt: Date | null;
  readonly createdAt: Date;
}

export interface NewChoreLog {
  readonly id: string;
  readonly householdId: string;
  readonly choreId: string;
  readonly memberId: string;
  readonly doneAt: Date;
  readonly source: LogSource;
  readonly taskId: string | null;
  readonly points: number;
  readonly passBonus: number;
  readonly createdAt: Date;
}

/** Who last did a chore, for the quick-log grid's "last done" line. */
export interface LastLog {
  readonly id: string;
  readonly choreId: string;
  readonly memberId: string;
  readonly doneAt: Date;
}

export interface ChoreLogRepository {
  insert(log: NewChoreLog): Promise<ChoreLogRecord>;
  findById(id: string): Promise<ChoreLogRecord | null>;
  /** Reads the log and holds its row until the transaction ends. */
  lockById(id: string): Promise<ChoreLogRecord | null>;
  /**
   * An active log of this chore by this member completed within `windowMs` of
   * `doneAt`, in either direction — the candidate for the duplicate guard. A
   * backdated log is not the member's most recent one, so proximity in time is
   * what has to be searched for, not recency.
   */
  findActiveNear(
    choreId: string,
    memberId: string,
    doneAt: Date,
    windowMs: number,
  ): Promise<ChoreLogRecord | null>;
  /**
   * The most recently *written* active log of this chore. Backdating means the
   * newest completion is not necessarily the last word on the chore's schedule;
   * the last log written is.
   */
  findLatestCreated(choreId: string): Promise<ChoreLogRecord | null>;
  /**
   * The log of this chore written immediately before `before`, undone ones
   * included. It names the occurrence that came just before — the task `before`
   * closed was created when *this* log closed its own — which is what an undo
   * follows when it rewinds a chain of logs that were undone out of order.
   */
  findPreviousCreated(
    choreId: string,
    before: { readonly id: string; readonly createdAt: Date },
  ): Promise<ChoreLogRecord | null>;
  /** Newest first, undone logs excluded — exactly what `currentStreak` expects. */
  listRecentByChore(choreId: string, limit: number): Promise<ChoreLogRecord[]>;
  /** The latest active log of every chore in the household, one row per chore. */
  listLastByHousehold(householdId: string): Promise<LastLog[]>;
  /** Undoes a log that is still active; `null` means somebody already undid it. */
  markUndone(id: string, undoneAt: Date): Promise<ChoreLogRecord | null>;
}
