import type { Assignment } from './assignment.js';
import { nextInRotation } from './assignment.js';
import { passCost } from './points.js';

export type PassRejection =
  | 'task_not_open'
  | 'not_assignee'
  | 'not_rotating'
  | 'already_passed'
  | 'insufficient_points'
  | 'no_receiver';

export interface PassableTask {
  readonly status: 'open' | 'done';
  readonly assigneeId?: string | null;
  readonly passedFromId?: string | null;
}

export interface PassableChore {
  readonly points: number;
  readonly assignment: Assignment;
}

export interface EvaluatePassInput {
  readonly task: PassableTask;
  readonly chore: PassableChore;
  readonly passerMemberId: string;
  readonly passerBalance: number;
  readonly activeMemberIds: readonly string[];
}

export type PassEvaluation =
  | { readonly ok: true; readonly receiverId: string; readonly cost: number }
  | { readonly ok: false; readonly reason: PassRejection };

/**
 * Only the current assignee of an open, rotating task may pass it, once, and
 * only while they can pay twice the chore points. The rotation cursor is left
 * alone on purpose, so the receiver naturally gets two turns in a row.
 */
export function evaluatePass({
  task,
  chore,
  passerMemberId,
  passerBalance,
  activeMemberIds,
}: EvaluatePassInput): PassEvaluation {
  if (task.status !== 'open') return { ok: false, reason: 'task_not_open' };
  if (task.assigneeId !== passerMemberId) return { ok: false, reason: 'not_assignee' };
  if (chore.assignment.mode !== 'rotate') return { ok: false, reason: 'not_rotating' };
  if (task.passedFromId !== null && task.passedFromId !== undefined) {
    return { ok: false, reason: 'already_passed' };
  }

  const cost = passCost(chore.points);
  if (passerBalance < cost) return { ok: false, reason: 'insufficient_points' };

  const receiverId = nextInRotation(chore.assignment.memberIds, passerMemberId, activeMemberIds);
  if (receiverId === null) return { ok: false, reason: 'no_receiver' };

  return { ok: true, receiverId, cost };
}
