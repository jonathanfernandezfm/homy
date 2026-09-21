import { canUndo, DomainError, rewindRotationCursor } from '@homy/domain';
import type { ChoreRecord } from '../../chores/application/ports.js';
import { requireActiveMember } from '../../households/application/require-member.js';
import type { AppDeps, Repositories } from '../../platform/deps.js';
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

/** Gives the rotation back a turn one of its tasks had consumed. */
function turnRewinder(repos: Repositories, chore: ChoreRecord) {
  let cursor = chore.rotationCursor;
  return async (): Promise<void> => {
    cursor = rewindRotationCursor(chore.assignment, cursor);
    await repos.chores.update(chore.id, { rotationCursor: cursor });
  };
}

/**
 * Walks back through occurrences whose logs were already undone.
 *
 * Undoing the newest log reopens the task it closed. But a log written earlier
 * may have been undone first — backdating means the newest completion is not
 * the newest log — and that older occurrence is still sitting `done` under a
 * log that no longer counts, with the turn it consumed still spent. Stepping
 * back one log at a time until an active log is reached leaves the chore in the
 * same state whichever order the undos arrived in (spec §3.1).
 */
async function rewindUndoneChain(
  repos: Repositories,
  chore: ChoreRecord,
  undone: ChoreLogRecord,
  reopened: TaskRecord,
  rewindTurn: () => Promise<void>,
): Promise<TaskRecord> {
  let log = undone;
  let openTask = reopened;

  for (;;) {
    const previous = await repos.logs.findPreviousCreated(chore.id, log);
    // An active log still holds its occurrence; the calendar stops here.
    if (previous === null || previous.undoneAt === null) return openTask;
    if (previous.taskId === null || previous.taskId === openTask.id) return openTask;
    // Somebody spent points to hand this one over; the rewind does not take
    // that away, exactly as a withdrawal does not.
    if (openTask.passedFromId !== null) return openTask;

    const predecessor = await repos.tasks.findById(previous.taskId);
    if (predecessor === null || predecessor.status !== 'done') return openTask;

    // Deleted first: a chore may only ever have one open task.
    await repos.tasks.deleteById(openTask.id);
    await rewindTurn();
    const restored = await repos.tasks.reopen(predecessor.id);
    if (restored === null) throw new Error(`Expected task ${predecessor.id} to reopen`);

    openTask = restored;
    log = previous;
  }
}

/**
 * Undo is the safety net under one-tap logging: within the window, the logger
 * can put everything back exactly as it was — the points, the task they closed,
 * and the successor that closing it created.
 */
export async function undoLog(deps: AppDeps, input: UndoLogInput): Promise<UndoLogResult> {
  const result = await deps.transaction(async (repos) => {
    // Read once without a lock, only to learn whose log this is and which chore
    // it belongs to; nothing here is trusted once the locks are held.
    const found = await repos.logs.findById(input.logId);
    if (found === null) throw notFound('log_not_found');
    const member = await requireActiveMember(
      repos,
      found.householdId,
      input.userId,
      'log_not_found',
    );

    // Locks in the global order: membership → chore → chore_log → task (spec
    // §9). The membership row first, because the balance below decides whether
    // this undo may happen at all and a pass spending the same member's points
    // must not be reading it at the same time. Then the chore, so an undo
    // queues up behind any log or edit of it — and behind any pass of its task.
    // Then the log itself, so two undos of it cannot both go ahead.
    await repos.members.lockById(member.id);
    const chore = await repos.chores.lockById(found.choreId);
    if (chore === null) throw notFound('log_not_found');
    const log = await repos.logs.lockById(input.logId);
    if (log === null) throw notFound('log_not_found');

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

    // The successor only exists because this log completed a task, so it goes
    // with it — unless somebody already paid to pass it on, in which case the
    // schedule has moved on and only the points are reversed. A log that closed
    // no task created no successor, and whatever is open came from elsewhere.
    const open =
      isLatest && log.taskId !== null ? await repos.tasks.findOpenByChore(chore.id) : null;
    // Read again under its own lock, last in the global order: a task somebody
    // paid to pass on is never withdrawn, and that has to be decided on the row
    // as it is now rather than on the copy read a moment ago.
    const successor = open === null ? null : await repos.tasks.lockById(open.id);
    const rewindTurn = turnRewinder(repos, chore);
    const withdrawn =
      successor !== null &&
      successor.id !== log.taskId &&
      successor.status === 'open' &&
      successor.passedFromId === null;
    if (withdrawn && successor !== null) {
      await repos.tasks.deleteById(successor.id);
      // That task had taken somebody's turn; withdrawing it gives the turn back.
      await rewindTurn();
    }

    // A chore that has been archived, or no longer repeats, has nothing for a
    // task to go back to: the points are reversed, the calendar is left alone.
    const schedulable = chore.archivedAt === null && chore.recurrence !== null;
    const reopened =
      isLatest && schedulable && log.taskId !== null && (withdrawn || successor === null)
        ? await repos.tasks.reopen(log.taskId)
        : null;
    const reopenedTask =
      reopened === null ? null : await rewindUndoneChain(repos, chore, log, reopened, rewindTurn);

    return {
      log: undone,
      pointsReversed,
      balance: await repos.points.balanceOf(log.memberId),
      reopenedTask,
      removedTaskId: withdrawn && successor !== null ? successor.id : null,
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
