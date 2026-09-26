import type { LogSource, Streak } from '@homy/domain';
import {
  currentStreak,
  DomainError,
  DUPLICATE_WINDOW_MS,
  isDuplicateLog,
  pointsForCompletion,
  toLocalDate,
  validateDoneAt,
} from '@homy/domain';
import { requireActiveMember } from '../../households/application/require-member.js';
import type { AppDeps, Repositories } from '../../platform/deps.js';
import { notFound } from '../../platform/errors.js';
import type { ChoreLoggedEvent } from '../../platform/events.js';
import { publishEvent } from '../../platform/events.js';
import { materializeNextTask } from '../../schedule/application/materialize-next-task.js';
import type { TaskRecord } from '../../schedule/application/ports.js';
import type { ChoreLogRecord } from './ports.js';

/** How far back a streak is read; longer runs than this are rare and harmless. */
const STREAK_SCAN_LIMIT = 100;

export interface LogChoreInput {
  readonly choreId: string;
  readonly userId: string;
  readonly source: LogSource;
  /** Defaults to now; may be backdated up to a week, never set in the future. */
  readonly doneAt?: Date | null;
}

export interface LogChoreResult {
  readonly log: ChoreLogRecord;
  readonly pointsEarned: number;
  readonly passBonus: number;
  /** The logger's balance after this log. */
  readonly balance: number;
  readonly completedTask: TaskRecord | null;
  readonly nextTask: TaskRecord | null;
  readonly streak: Streak | null;
  /** True when a double tap hit the guard: nothing was written. */
  readonly duplicate: boolean;
}

async function streakOf(repos: Repositories, choreId: string): Promise<Streak | null> {
  return currentStreak(await repos.logs.listRecentByChore(choreId, STREAK_SCAN_LIMIT));
}

interface Outcome {
  readonly result: LogChoreResult;
  readonly event: ChoreLoggedEvent | null;
}

/**
 * One tap. It writes the log, pays the points (plus the bonus for rescuing a
 * passed task), closes the open task and puts the next one on the calendar —
 * all in one transaction over a locked chore row, so two taps landing together
 * queue up behind each other instead of racing for the chore's one open task.
 *
 * The chore is the only row this takes an explicit lock on, and everything it
 * writes afterwards belongs to the chore or the task, which come later in the
 * global order (household → membership → chore → chore_log → task, spec §9).
 */
export async function logChore(deps: AppDeps, input: LogChoreInput): Promise<LogChoreResult> {
  const outcome = await deps.transaction(async (repos): Promise<Outcome> => {
    const chore = await repos.chores.lockById(input.choreId);
    if (chore === null) throw notFound('chore_not_found');

    const member = await requireActiveMember(
      repos,
      chore.householdId,
      input.userId,
      'chore_not_found',
    );
    if (chore.archivedAt !== null) throw new DomainError('chore_archived');

    const now = deps.clock.now();
    const doneAt = input.doneAt ?? now;
    const range = validateDoneAt(doneAt, now);
    if (!range.ok) throw new DomainError(range.reason);

    // A double tap or a second scan of the same sticker is the same chore,
    // logged once. The earlier log is handed back untouched. It is looked up by
    // how close it lands to this completion, not by how recently it was written,
    // so resubmitting a backdated log is caught as well.
    const previous = await repos.logs.findActiveNear(
      chore.id,
      member.id,
      doneAt,
      DUPLICATE_WINDOW_MS,
    );
    if (previous !== null && isDuplicateLog(previous.doneAt, doneAt)) {
      return {
        result: {
          log: previous,
          pointsEarned: previous.points,
          passBonus: previous.passBonus,
          balance: await repos.points.balanceOf(member.id),
          completedTask: null,
          nextTask: null,
          streak: await streakOf(repos, chore.id),
          duplicate: true,
        },
        event: null,
      };
    }

    const openTask = await repos.tasks.findOpenByChore(chore.id);
    const earned = pointsForCompletion({
      chorePoints: chore.points,
      task: openTask,
      loggerMemberId: member.id,
    });

    const log = await repos.logs.insert({
      id: deps.ids.next(),
      householdId: chore.householdId,
      choreId: chore.id,
      memberId: member.id,
      doneAt,
      source: input.source,
      taskId: openTask?.id ?? null,
      points: earned.points,
      passBonus: earned.passBonus,
      createdAt: now,
    });

    await repos.points.insert({
      id: deps.ids.next(),
      householdId: chore.householdId,
      memberId: member.id,
      delta: earned.points,
      reason: 'chore_log',
      refId: log.id,
      createdAt: now,
    });
    if (earned.passBonus > 0) {
      await repos.points.insert({
        id: deps.ids.next(),
        householdId: chore.householdId,
        memberId: member.id,
        delta: earned.passBonus,
        reason: 'pass_bonus',
        refId: log.id,
        createdAt: now,
      });
    }

    const completedTask =
      openTask === null ? null : await repos.tasks.complete(openTask.id, log.id);

    const household = await repos.households.findById(chore.householdId);
    if (household === null) throw notFound('household_not_found');
    const materialized = await materializeNextTask(deps, repos, chore, {
      completedOn: toLocalDate(doneAt, household.timezone),
      // A task a plan pulled forward still covers the slot it was moved from.
      previousDueOn: openTask === null ? null : (openTask.scheduledDueOn ?? openTask.dueOn),
    });

    const streak = await streakOf(repos, chore.id);
    return {
      result: {
        log,
        pointsEarned: earned.points,
        passBonus: earned.passBonus,
        balance: await repos.points.balanceOf(member.id),
        completedTask,
        nextTask: materialized?.task ?? null,
        streak,
        duplicate: false,
      },
      event: {
        type: 'chore_logged',
        householdId: chore.householdId,
        choreId: chore.id,
        logId: log.id,
        memberId: member.id,
        taskId: openTask?.id ?? null,
        source: input.source,
        points: earned.points,
        passBonus: earned.passBonus,
        passedFromId: openTask?.passedFromId ?? null,
        streakLength: streak?.length ?? 1,
        doneAt,
      },
    };
  });

  if (outcome.event !== null) await publishEvent(deps.events, outcome.event);
  return outcome.result;
}
