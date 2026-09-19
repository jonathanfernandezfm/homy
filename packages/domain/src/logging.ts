import type { DomainErrorReason } from './errors.js';
import { passBonus } from './points.js';

/**
 * How close two logs of the same chore by the same member have to be, in either
 * direction, to be one tap. Published because a backdated log is not necessarily
 * the newest one, so callers have to search a window rather than read the last row.
 */
export const DUPLICATE_WINDOW_MS = 60 * 1_000;
const MAX_BACKDATE_MS = 7 * 24 * 60 * 60 * 1_000;
const UNDO_WINDOW_MS = 24 * 60 * 60 * 1_000;

export type CheckResult<Reason extends DomainErrorReason> =
  | { readonly ok: true }
  | { readonly ok: false; readonly reason: Reason };

/**
 * Same member, same chore, twice inside a minute: a double tap or a double scan,
 * not two separate chores. Both arguments are completion times, so a resubmitted
 * backdated log is caught by how close it lands, not by how recently it arrived.
 */
export function isDuplicateLog(previousDoneAt: Date | null | undefined, doneAt: Date): boolean {
  if (previousDoneAt === null || previousDoneAt === undefined) return false;
  return Math.abs(doneAt.getTime() - previousDoneAt.getTime()) < DUPLICATE_WINDOW_MS;
}

/** `doneAt` may be backdated up to seven days, but never set in the future. */
export function validateDoneAt(doneAt: Date, now: Date): CheckResult<'done_at_out_of_range'> {
  const elapsed = now.getTime() - doneAt.getTime();
  if (!Number.isFinite(elapsed) || elapsed < 0 || elapsed > MAX_BACKDATE_MS) {
    return { ok: false, reason: 'done_at_out_of_range' };
  }
  return { ok: true };
}

export interface UndoableLog {
  readonly memberId: string;
  readonly doneAt: Date;
  /**
   * When the log row was written. The undo window runs from here rather than
   * from `doneAt` so a backdated log can still be corrected right away.
   */
  readonly createdAt?: Date | null;
  readonly undoneAt?: Date | null;
}

export interface CanUndoInput {
  readonly log: UndoableLog;
  readonly memberId: string;
  readonly now: Date;
}

export function canUndo({
  log,
  memberId,
  now,
}: CanUndoInput): CheckResult<'not_owner' | 'undo_window_expired' | 'already_undone'> {
  if (log.memberId !== memberId) return { ok: false, reason: 'not_owner' };
  if (log.undoneAt !== null && log.undoneAt !== undefined) {
    return { ok: false, reason: 'already_undone' };
  }
  const loggedAt = log.createdAt ?? log.doneAt;
  if (now.getTime() - loggedAt.getTime() > UNDO_WINDOW_MS) {
    return { ok: false, reason: 'undo_window_expired' };
  }
  return { ok: true };
}

export interface CompletedTaskFacts {
  readonly passedFromId?: string | null;
}

export interface PointsForCompletionInput {
  readonly chorePoints: number;
  readonly task: CompletedTaskFacts | null | undefined;
  readonly loggerMemberId: string;
}

export interface CompletionPoints {
  readonly points: number;
  readonly passBonus: number;
}

/** Points earned by a log: the chore points, plus the bonus for rescuing a passed task. */
export function pointsForCompletion({
  chorePoints,
  task,
  loggerMemberId,
}: PointsForCompletionInput): CompletionPoints {
  const passedFromId = task?.passedFromId ?? null;
  const earnsBonus = passedFromId !== null && passedFromId !== loggerMemberId;
  return { points: chorePoints, passBonus: earnsBonus ? passBonus(chorePoints) : 0 };
}
