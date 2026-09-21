import type { Assignment } from '@homy/domain';
import type { Repositories } from '../../platform/deps.js';
import { badRequest } from '../../platform/errors.js';

function namedMembers(assignment: Assignment): readonly string[] {
  if (assignment.mode === 'fixed') return [assignment.memberId];
  return assignment.mode === 'rotate' ? assignment.memberIds : [];
}

/**
 * An assignment may only name active members of the chore's own household —
 * otherwise a task could be handed to a stranger, or to somebody who left.
 */
export async function assertAssignable(
  repos: Repositories,
  householdId: string,
  assignment: Assignment,
): Promise<void> {
  const named = namedMembers(assignment);
  if (named.length === 0) return;

  const active = new Set((await repos.members.listActive(householdId)).map((member) => member.id));
  if (!named.every((memberId) => active.has(memberId))) throw badRequest('invalid_assignment');
}
