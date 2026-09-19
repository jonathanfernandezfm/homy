import { canUndo, DomainError, rewindRotationCursor } from '@homy/domain';
import { requireActiveMember } from '../../households/application/require-member.js';
import type { AppDeps } from '../../platform/deps.js';
import { notFound } from '../../platform/errors.js';
import { publishEvent } from '../../platform/events.js';
import type { TaskRecord } from '../../schedule/application/ports.js';
import type { ChoreLogRecord } from './ports.js';

export interface UndoLogInput {
  readonly logId: string;
  readonly userId: string;
}

export interface UndoLogResult {
  readonly log: ChoreLogRecord;
  /** Points taken back: the chore points plus any pass bonus. */
  readonly pointsReversed: number;
  readonly balance: number;
  /** The task that went back to `open`, when the log had closed one. */
  readonly reopenedTask: TaskRecord | null;
  /** The successor that was withdrawn along with it. */
  readonly removedTaskId: string | null;
}

/**
 * Undo is the safety net under one-tap logging: within the window, the logger
 * can put everything back exactly as it was — the points, the task they closed,
 * and the successor that closing it created.
 */
export async function undoLog(deps: AppDeps, input: UndoLogInput): Promise<UndoLogResult> {
  const result = await deps.transaction(async (repos) => {
    const found = await repos.logs.findById(input.logId);
    if (found === null) throw notFound('log_not_found');

    // The chore first, so an undo queues up behind any log or edit of the same
    // chore; then the log itself, so two undos of it cannot both go ahead.
    const chore = await repos.chores.lockById(found.choreId);
    if (chore === null) throw notFound('log_not_found');
    const log = await repos.logs.lockById(input.logId);
    if (log === null) throw notFound('log_not_found');

    const member = await requireActiveMember(repos, log.householdId, input.userId, 'log_not_found');
    const verdict = canUndo({ log, memberId: member.id, now: deps.clock.now() });
    if (!verdict.ok) throw new DomainError(verdict.reason);

    // Points already spent cannot be taken back: undoing a log whose points paid
    // for a pass would leave the member owing the household (spec §3.1).
    const pointsReversed = log.points + log.passBonus;
    const balance = await repos.points.balanceOf(log.memberId);
    if (balance - pointsReversed < 0) throw new DomainError('undo_would_overdraw');

    // Restoring the schedule only makes sense while this is still the last word
    // on the chore; if somebody logged it again afterwards, the calendar has
    // moved on and undoing an older log must only give the points back. "Last
    // word" is the log written most recently, which a backdated log is not.
    const newest = await repos.logs.findLatestCreated(log.choreId);
    const isLatest = newest?.id === log.id;

    const undone = await repos.logs.markUndone(log.id, deps.clock.now());
    if (undone === null) throw new DomainError('already_undone');

    if (pointsReversed !== 0) {
      await repos.points.insert({
        id: deps.ids.next(),
        householdId: log.householdId,
        memberId: log.memberId,
        delta: -pointsReversed,
        reason: 'undo',
        refId: log.id,
        createdAt: deps.clock.now(),
      });
    }

    // The successor only exists because this log completed its predecessor, so
    // it goes with it — unless somebody already paid to pass it on, in which
    // case the schedule has moved on and only the points are reversed.
    const successor = isLatest ? await repos.tasks.findOpenByChore(log.choreId) : null;
    const withdrawable =
      successor !== null && successor.id !== log.taskId && successor.passedFromId === null;
    if (withdrawable && successor !== null) {
      await repos.tasks.deleteById(successor.id);
      // That task had taken somebody's turn; withdrawing it gives the turn back.
      await repos.chores.update(chore.id, {
        rotationCursor: rewindRotationCursor(chore.assignment, chore.rotationCursor),
      });
    }

    // A chore that has been archived, or no longer repeats, has nothing for a
    // task to go back to: the points are reversed, the calendar is left alone.
    const schedulable = chore.archivedAt === null && chore.recurrence !== null;
    const reopenedTask =
      isLatest && schedulable && log.taskId !== null && (withdrawable || successor === null)
        ? await repos.tasks.reopen(log.taskId)
        : null;

    return {
      log: undone,
      pointsReversed,
      balance: await repos.points.balanceOf(log.memberId),
      reopenedTask,
      removedTaskId: withdrawable && successor !== null ? successor.id : null,
    };
  });

  await publishEvent(deps.events, {
    type: 'log_undone',
    householdId: result.log.householdId,
    logId: result.log.id,
    choreId: result.log.choreId,
    memberId: result.log.memberId,
    pointsReversed: result.pointsReversed,
    undoneAt: result.log.undoneAt ?? deps.clock.now(),
  });

  return result;
}
