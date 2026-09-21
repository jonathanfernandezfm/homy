import { DomainError, evaluatePass } from '@homy/domain';
import { requireActiveMember } from '../../households/application/require-member.js';
import type { AppDeps } from '../../platform/deps.js';
import { notFound } from '../../platform/errors.js';
import { publishEvent } from '../../platform/events.js';
import type { TaskRecord } from './ports.js';

export interface PassTaskInput {
  readonly taskId: string;
  readonly userId: string;
}

export interface PassTaskResult {
  readonly task: TaskRecord;
  readonly receiverId: string;
  readonly cost: number;
  /** The passer's balance after paying. */
  readonly balance: number;
}

/**
 * Spending points to hand a task on.
 *
 * The task id is all the caller gives, so the task is read once without any
 * lock — purely to learn which member and which chore this is about — and then
 * every lock is taken in the household → membership → chore → chore_log → task
 * order every transaction in this API follows (spec §9). Nothing read before
 * those locks is trusted afterwards: the task is read again underneath them and
 * `evaluatePass` re-decides it is still open, still the caller's, not already
 * passed, and still affordable. The membership lock is what stops one person
 * passing two tasks at once from spending the same points twice; the chore lock
 * is what keeps a pass from racing a log or an undo of the same chore.
 */
export async function passTask(deps: AppDeps, input: PassTaskInput): Promise<PassTaskResult> {
  const result = await deps.transaction(async (repos) => {
    const found = await repos.tasks.findById(input.taskId);
    if (found === null) throw notFound('task_not_found');

    const member = await requireActiveMember(
      repos,
      found.householdId,
      input.userId,
      'task_not_found',
    );

    await repos.members.lockById(member.id);
    const chore = await repos.chores.lockById(found.choreId);
    if (chore === null) throw notFound('chore_not_found');
    const task = await repos.tasks.lockById(found.id);
    if (task === null) throw notFound('task_not_found');

    const balance = await repos.points.balanceOf(member.id);
    const active = await repos.members.listActive(task.householdId);
    const evaluation = evaluatePass({
      task,
      chore,
      passerMemberId: member.id,
      passerBalance: balance,
      activeMemberIds: active.map((entry) => entry.id),
    });
    if (!evaluation.ok) throw new DomainError(evaluation.reason);

    await repos.points.insert({
      id: deps.ids.next(),
      householdId: task.householdId,
      memberId: member.id,
      delta: -evaluation.cost,
      reason: 'pass_spent',
      refId: task.id,
      createdAt: deps.clock.now(),
    });

    // The rotation cursor is deliberately untouched: the receiver's own turn is
    // still ahead of them, which is what makes a pass cost two turns in a row.
    const passed = await repos.tasks.pass(task.id, {
      assigneeId: evaluation.receiverId,
      passedFromId: member.id,
      passCost: evaluation.cost,
    });
    if (passed === null) throw notFound('task_not_found');

    return {
      task: passed,
      receiverId: evaluation.receiverId,
      cost: evaluation.cost,
      balance: balance - evaluation.cost,
      passerId: member.id,
    };
  });

  await publishEvent(deps.events, {
    type: 'task_passed',
    householdId: result.task.householdId,
    taskId: result.task.id,
    choreId: result.task.choreId,
    fromMemberId: result.passerId,
    toMemberId: result.receiverId,
    cost: result.cost,
    dueOn: result.task.dueOn,
    passedAt: deps.clock.now(),
  });

  return {
    task: result.task,
    receiverId: result.receiverId,
    cost: result.cost,
    balance: result.balance,
  };
}
