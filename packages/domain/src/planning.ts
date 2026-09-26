import type { LocalDate } from './local-date.js';
import { compareLocalDate } from './local-date.js';

export type PlanRejection = 'chore_archived' | 'assignee_not_active';

export interface PlannableChore {
  readonly archivedAt?: Date | null;
}

export interface PlannableTask {
  readonly dueOn: LocalDate;
  /** The slot the task was due on before a plan first moved it, if one did. */
  readonly scheduledDueOn?: LocalDate | null;
  readonly assigneeId?: string | null;
}

export interface PlanTaskInput {
  readonly chore: PlannableChore;
  /** The chore's one open task, or `null` when it has none. */
  readonly openTask: PlannableTask | null;
  /** The household's local date. */
  readonly today: LocalDate;
  /** The member the chore is being planned for. */
  readonly assigneeId: string;
  readonly activeMemberIds: readonly string[];
}

export type PlanDecision =
  | {
      /** Pull the open task into today; it still covers the slot it came from. */
      readonly ok: true;
      readonly action: 'move';
      readonly dueOn: LocalDate;
      readonly scheduledDueOn: LocalDate;
      readonly assigneeId: string;
    }
  | {
      /** Already due by today: only who does it changes. */
      readonly ok: true;
      readonly action: 'reassign';
      readonly assigneeId: string;
    }
  | {
      /** No open task to move: a new one, due today. */
      readonly ok: true;
      readonly action: 'create';
      readonly dueOn: LocalDate;
      readonly assigneeId: string;
    }
  | { readonly ok: false; readonly reason: PlanRejection };

/**
 * What planning a chore into today does to it. Planning never adds a second
 * open task: a chore that already has one gets that task pulled into today, and
 * the slot it was due on is remembered so completing it counts as that
 * occurrence — the next one is not due again before its own date.
 *
 * A chore without an open task gets one due today. That is always the case for
 * a chore that does not repeat; a repeating chore only lacks one when the
 * scheduler's safety net has not put it back yet, and creating it here is the
 * same outcome, only due today.
 *
 * Planning is free, so nothing here looks at points, passes or the rotation.
 */
export function planTask({
  chore,
  openTask,
  today,
  assigneeId,
  activeMemberIds,
}: PlanTaskInput): PlanDecision {
  if (chore.archivedAt !== null && chore.archivedAt !== undefined) {
    return { ok: false, reason: 'chore_archived' };
  }
  if (!activeMemberIds.includes(assigneeId)) return { ok: false, reason: 'assignee_not_active' };

  if (openTask === null) return { ok: true, action: 'create', dueOn: today, assigneeId };

  if (compareLocalDate(openTask.dueOn, today) <= 0) {
    return { ok: true, action: 'reassign', assigneeId };
  }

  return {
    ok: true,
    action: 'move',
    dueOn: today,
    scheduledDueOn: openTask.scheduledDueOn ?? openTask.dueOn,
    assigneeId,
  };
}
