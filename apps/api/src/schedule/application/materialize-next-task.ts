import type { LocalDate } from '@homy/domain';
import {
  firstDueOn,
  nextDueOn,
  resolveAssignee,
  rewindRotationCursor,
  toLocalDate,
} from '@homy/domain';
import type { ChoreRecord } from '../../chores/application/ports.js';
import type { AppDeps, Repositories } from '../../platform/deps.js';
import { notFound } from '../../platform/errors.js';
import type { TaskRecord } from './ports.js';

export interface MaterializeContext {
  /** Local date the chore was just done on; absent for a brand new chore. */
  readonly completedOn?: LocalDate | null;
  /** Due date of the task that was just closed, so a missed slot is not repeated. */
  readonly previousDueOn?: LocalDate | null;
  /** Keeps an existing due date instead of deriving one, when only the rotation changed. */
  readonly dueOn?: LocalDate | null;
  /**
   * The slot a kept due date still covers, when a plan moved it (see
   * `TaskRecord.scheduledDueOn`). Only meaningful with `dueOn`: a derived due
   * date is a fresh slot and covers nothing else.
   */
  readonly scheduledDueOn?: LocalDate | null;
  /**
   * Re-creates the task for the turn that is already under way instead of the
   * next one: the member who owned it keeps it and the rotation does not move
   * on. Set when a task is replaced rather than earned — rewriting a chore's
   * calendar must not cost anybody their turn.
   */
  readonly keepTurn?: boolean;
}

export interface Materialization {
  readonly task: TaskRecord;
  /** The chore with its rotation cursor and anchor as they are now stored. */
  readonly chore: ChoreRecord;
}

/**
 * The single place a task is created. Everything else — creating a chore,
 * editing one, logging one — comes through here, so "one open task per chore,
 * due in the household's own timezone, owned by whoever's turn it is" is stated
 * once. Callers must have cleared any existing open task first.
 */
export async function materializeNextTask(
  deps: AppDeps,
  repos: Repositories,
  chore: ChoreRecord,
  context: MaterializeContext = {},
): Promise<Materialization | null> {
  if (chore.recurrence === null || chore.archivedAt !== null) return null;

  const household = await repos.households.findById(chore.householdId);
  if (household === null) throw notFound('household_not_found');

  const today = toLocalDate(deps.clock.now(), household.timezone);
  const completedOn = context.completedOn ?? null;
  const dueOn =
    context.dueOn ??
    (completedOn === null
      ? firstDueOn(chore.recurrence, today)
      : nextDueOn(chore.recurrence, {
          completedOn,
          previousDueOn: context.previousDueOn ?? null,
        }));

  // The stored cursor already points at the turn *after* the one in play, so
  // re-creating the current task means resolving from the turn before it.
  const keepTurn = context.keepTurn === true;
  const active = await repos.members.listActive(chore.householdId);
  const { assigneeId, nextCursor } = resolveAssignee({
    assignment: chore.assignment,
    rotationCursor: keepTurn
      ? rewindRotationCursor(chore.assignment, chore.rotationCursor)
      : chore.rotationCursor,
    rotationAnchor: chore.rotationAnchor,
    dueOn,
    activeMemberIds: active.map((member) => member.id),
  });

  // The anchor is set once, by the first task, and then week/month rotations
  // count their turns from it forever.
  const rotationAnchor = chore.rotationAnchor ?? dueOn;
  const updated = await repos.chores.update(chore.id, {
    rotationCursor: keepTurn ? chore.rotationCursor : nextCursor,
    rotationAnchor,
  });

  const task = await repos.tasks.insert({
    id: deps.ids.next(),
    householdId: chore.householdId,
    choreId: chore.id,
    dueOn,
    // A derived due date is a fresh slot, so a covered slot only survives a kept one.
    scheduledDueOn: context.dueOn ? (context.scheduledDueOn ?? null) : null,
    assigneeId,
    createdAt: deps.clock.now(),
  });

  return { task, chore: updated ?? chore };
}
