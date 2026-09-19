import { z } from 'zod';
import type { LocalDate } from './local-date.js';
import { isoWeeksBetween, monthsBetween } from './local-date.js';

const memberIdSchema = z.string().min(1);

export const assignmentSchema = z.discriminatedUnion('mode', [
  z.object({ mode: z.literal('anyone') }),
  z.object({ mode: z.literal('fixed'), memberId: memberIdSchema }),
  z.object({
    mode: z.literal('rotate'),
    memberIds: z.array(memberIdSchema).min(1),
    period: z.enum(['occurrence', 'week', 'month']),
  }),
]);

export type Assignment = z.infer<typeof assignmentSchema>;
export type RotationPeriod = Extract<Assignment, { mode: 'rotate' }>['period'];

function modulo(value: number, divisor: number): number {
  return ((value % divisor) + divisor) % divisor;
}

/** First member at or after `startIndex` (cyclically) who is still in the household. */
function firstActiveFrom(
  memberIds: readonly string[],
  startIndex: number,
  activeMembers: ReadonlySet<string>,
): string | null {
  for (let step = 0; step < memberIds.length; step += 1) {
    const candidate = memberIds[(startIndex + step) % memberIds.length];
    if (candidate !== undefined && activeMembers.has(candidate)) return candidate;
  }
  return null;
}

export interface ResolveAssigneeInput {
  readonly assignment: Assignment;
  readonly rotationCursor: number;
  /** Date the rotation started; only used by the `week` and `month` periods. */
  readonly rotationAnchor?: LocalDate | null;
  readonly dueOn: LocalDate;
  readonly activeMemberIds: readonly string[];
}

export interface ResolvedAssignee {
  /** `null` means "anyone can do it", either by design or by fallback. */
  readonly assigneeId: string | null;
  readonly nextCursor: number;
}

function turnIndex(input: ResolveAssigneeInput, period: RotationPeriod, size: number): number {
  const { rotationCursor, rotationAnchor, dueOn } = input;
  if (period === 'occurrence') return modulo(rotationCursor, size);
  const anchor = rotationAnchor ?? dueOn;
  const periods = period === 'week' ? isoWeeksBetween(anchor, dueOn) : monthsBetween(anchor, dueOn);
  return modulo(periods, size);
}

/**
 * Decides who owns a task being materialized. Members who left are skipped; if
 * the whole rotation has left, the task falls back to "anyone".
 */
export function resolveAssignee(input: ResolveAssigneeInput): ResolvedAssignee {
  const { assignment, rotationCursor, activeMemberIds } = input;
  const activeMembers = new Set(activeMemberIds);

  if (assignment.mode === 'anyone') return { assigneeId: null, nextCursor: rotationCursor };
  if (assignment.mode === 'fixed') {
    const assigneeId = activeMembers.has(assignment.memberId) ? assignment.memberId : null;
    return { assigneeId, nextCursor: rotationCursor };
  }

  const size = assignment.memberIds.length;
  if (size === 0) return { assigneeId: null, nextCursor: rotationCursor };

  const index = turnIndex(input, assignment.period, size);
  // Only per-occurrence rotations consume the cursor; week/month rotations are
  // derived from the calendar, so their cursor must stay put.
  const nextCursor =
    assignment.period === 'occurrence' ? modulo(rotationCursor + 1, size) : rotationCursor;
  return { assigneeId: firstActiveFrom(assignment.memberIds, index, activeMembers), nextCursor };
}

/**
 * Puts back the turn a task consumed when it is withdrawn again — an undone log
 * takes its successor with it, and that successor must not cost the rotation a
 * turn. Only per-occurrence rotations consume one, so only they give one back.
 */
export function rewindRotationCursor(assignment: Assignment, rotationCursor: number): number {
  if (assignment.mode !== 'rotate' || assignment.period !== 'occurrence') return rotationCursor;
  const size = assignment.memberIds.length;
  if (size === 0) return rotationCursor;
  return modulo(rotationCursor - 1, size);
}

/**
 * The next active member after `afterMemberId` in the rotation order, used when
 * a task is passed. Returns `null` when nobody else is available.
 */
export function nextInRotation(
  memberIds: readonly string[],
  afterMemberId: string,
  activeMemberIds: readonly string[],
): string | null {
  const activeMembers = new Set(activeMemberIds);
  const position = memberIds.indexOf(afterMemberId);
  const start = position === -1 ? 0 : position + 1;
  for (let step = 0; step < memberIds.length; step += 1) {
    const candidate = memberIds[(start + step) % memberIds.length];
    if (candidate === undefined || candidate === afterMemberId) continue;
    if (activeMembers.has(candidate)) return candidate;
  }
  return null;
}
