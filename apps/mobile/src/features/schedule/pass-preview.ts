import {
  type Assignment,
  evaluatePass,
  nextInRotation,
  type PassRejection,
  passCost,
} from '@hofy/domain';

/**
 * What passing a task would cost, who would end up with it, and whether it can
 * be passed at all.
 *
 * Every question here is already answered by a rule in `@hofy/domain`, and this
 * module deliberately answers none of them itself: `evaluatePass` decides
 * whether the pass is allowed, `passCost` decides the price, `nextInRotation`
 * decides the receiver. They are the same functions `schedule/pass-task.ts` runs
 * on the server, given the same inputs, so the sheet promises exactly what the
 * API will do — and when the two ever disagree, the server still wins: the
 * confirmation sends `tasks.pass` and renders whatever reason comes back.
 *
 * A preview is not permission. It exists so the sheet can say "20 points, and
 * Luis takes it" before anybody spends anything, and so a refusal can be
 * explained kindly *before* it is a refusal.
 */

export interface PassTaskShape {
  readonly status: 'open' | 'done';
  readonly assigneeId: string | null;
  readonly passedFromId: string | null;
}

export interface PassChoreShape {
  readonly points: number;
  readonly assignment: Assignment;
}

export interface PassMemberShape {
  readonly memberId: string;
  readonly name: string;
}

export interface PassPreview {
  /** Twice the chore's points (spec §3.1). */
  readonly cost: number;
  /** The reader's balance if they went through with it. */
  readonly balanceAfter: number;
  /**
   * Who the turn would go to. Resolved even when the pass is refused for some
   * other reason, because "you would need 20 points to hand this to Luis" is a
   * kinder sentence than one with a blank in it.
   */
  readonly receiver: PassMemberShape | null;
  /** `null` when the pass would be accepted. */
  readonly rejection: PassRejection | null;
}

export interface PassPreviewInput {
  readonly task: PassTaskShape;
  readonly chore: PassChoreShape;
  /** The reader's membership in this household. */
  readonly memberId: string;
  readonly balance: number;
  /** Active members, as `points.balances` lists them. */
  readonly members: readonly PassMemberShape[];
}

/**
 * Whether a Today card should carry the action at all.
 *
 * Only on the reader's own turn, and only on a chore that takes turns — a
 * "Pass it on" button on somebody else's chore, or on one nobody is assigned,
 * is an offer the rules would always refuse, and offering it would be the
 * product asking a question it already knows the answer to.
 *
 * Everything *else* that can refuse a pass — not enough points, nobody left in
 * the rotation, already handed on once — keeps its button, because each of those
 * is worth explaining rather than hiding.
 */
export function isPassOffered(
  task: PassTaskShape,
  chore: PassChoreShape,
  memberId: string | null,
): boolean {
  if (memberId === null) return false;
  if (task.status !== 'open') return false;
  if (task.assigneeId !== memberId) return false;
  return chore.assignment.mode === 'rotate';
}

function receiverOf(
  assignment: Assignment,
  memberId: string,
  members: readonly PassMemberShape[],
): PassMemberShape | null {
  if (assignment.mode !== 'rotate') return null;
  const receiverId = nextInRotation(
    assignment.memberIds,
    memberId,
    members.map((member) => member.memberId),
  );
  if (receiverId === null) return null;
  return members.find((member) => member.memberId === receiverId) ?? null;
}

export function buildPassPreview(input: PassPreviewInput): PassPreview {
  const cost = passCost(input.chore.points);
  const evaluation = evaluatePass({
    task: input.task,
    chore: input.chore,
    passerMemberId: input.memberId,
    passerBalance: input.balance,
    activeMemberIds: input.members.map((member) => member.memberId),
  });

  return {
    cost,
    balanceAfter: input.balance - cost,
    receiver: receiverOf(input.chore.assignment, input.memberId, input.members),
    rejection: evaluation.ok ? null : evaluation.reason,
  };
}
