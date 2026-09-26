import type { PlanDecision } from '@homy/domain';
import { DomainError, planTask, toLocalDate } from '@homy/domain';
import type { ChoreRecord } from '../../chores/application/ports.js';
import type { AppDeps, Repositories } from '../../platform/deps.js';
import { notFound } from '../../platform/errors.js';
import { publishEvent } from '../../platform/events.js';
import type { TaskRecord } from './ports.js';

export interface PlanDayInput {
  readonly householdId: string;
  /** The caller's membership, already proven active by the procedure. */
  readonly plannerMemberId: string;
  readonly assigneeId: string;
  readonly choreIds: readonly string[];
}

export interface PlanDayResult {
  /** The planned task of each chore, in the order the chores were given. */
  readonly tasks: readonly TaskRecord[];
}

interface Planned {
  readonly chore: ChoreRecord;
  readonly openTask: TaskRecord | null;
  readonly decision: Extract<PlanDecision, { ok: true }>;
}

async function applyPlan(
  deps: AppDeps,
  repos: Repositories,
  { chore, openTask, decision }: Planned,
): Promise<TaskRecord> {
  if (decision.action === 'create') {
    return repos.tasks.insert({
      id: deps.ids.next(),
      householdId: chore.householdId,
      choreId: chore.id,
      dueOn: decision.dueOn,
      assigneeId: decision.assigneeId,
      createdAt: deps.clock.now(),
    });
  }

  if (openTask === null) throw new Error(`Expected chore ${chore.id} to have an open task`);
  const planned = await repos.tasks.plan(
    openTask.id,
    decision.action === 'move'
      ? {
          dueOn: decision.dueOn,
          assigneeId: decision.assigneeId,
          scheduledDueOn: decision.scheduledDueOn,
        }
      : {
          dueOn: openTask.dueOn,
          assigneeId: decision.assigneeId,
          scheduledDueOn: openTask.scheduledDueOn,
        },
  );
  if (planned === null) throw new Error(`Expected task ${openTask.id} to still be open`);
  return planned;
}

/**
 * Puts a handful of chores on today's list for one member.
 *
 * Every chore keeps its one open task: one due later is pulled into today and
 * remembers the slot it came from, one already due only changes hands, and a
 * chore with none gets a task due today (see `planTask`). Planning is free —
 * no points move, and neither the rotation cursor nor a pass on the task is
 * touched, so a passed task keeps its rescue bonus for whoever does it.
 *
 * All or nothing: every chore is locked and decided before anything is
 * written, and any refusal fails the whole plan. Locks follow the global order
 * (household → membership → chore → chore_log → task, spec §9): the assignee's
 * membership first, so they cannot leave half-way through being handed chores,
 * then the chores in id order, so two plans sharing chores queue up instead of
 * deadlocking, then their tasks.
 */
export async function planDay(deps: AppDeps, input: PlanDayInput): Promise<PlanDayResult> {
  const choreIds = [...new Set(input.choreIds)];

  const result = await deps.transaction(async (repos) => {
    const household = await repos.households.findById(input.householdId);
    if (household === null) throw notFound('household_not_found');
    const today = toLocalDate(deps.clock.now(), household.timezone);

    await repos.members.lockById(input.assigneeId);
    const active = await repos.members.listActive(input.householdId);
    const activeMemberIds = active.map((member) => member.id);

    const plans = new Map<string, Planned>();
    for (const choreId of [...choreIds].sort()) {
      const chore = await repos.chores.lockById(choreId);
      // Another household's chore is as missing as one that never existed.
      if (chore === null || chore.householdId !== input.householdId) {
        throw notFound('chore_not_found');
      }
      const openTask = await repos.tasks.findOpenByChore(chore.id);
      const decision = planTask({
        chore,
        openTask,
        today,
        assigneeId: input.assigneeId,
        activeMemberIds,
      });
      if (!decision.ok) {
        // An assignee outside the household is reported like any unknown
        // member, so the answer does not confirm another household has them.
        if (decision.reason === 'assignee_not_active') throw notFound('member_not_found');
        throw new DomainError(decision.reason);
      }
      plans.set(choreId, { chore, openTask, decision });
    }

    // Written in the same id order the chores were locked in.
    const tasks = new Map<string, TaskRecord>();
    for (const [choreId, plan] of plans) {
      tasks.set(choreId, await applyPlan(deps, repos, plan));
    }

    return {
      today,
      tasks: choreIds.map((choreId) => {
        const task = tasks.get(choreId);
        if (task === undefined) throw new Error(`Expected chore ${choreId} to be planned`);
        return task;
      }),
    };
  });

  await publishEvent(deps.events, {
    type: 'day_planned',
    householdId: input.householdId,
    plannerMemberId: input.plannerMemberId,
    assigneeId: input.assigneeId,
    choreIds,
    taskIds: result.tasks.map((task) => task.id),
    plannedOn: result.today,
    plannedAt: deps.clock.now(),
  });

  return { tasks: result.tasks };
}
