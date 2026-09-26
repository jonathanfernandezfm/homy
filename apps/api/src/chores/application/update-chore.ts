import type { ChoreInput } from '@homy/domain';
import type { AppDeps, Repositories } from '../../platform/deps.js';
import { publishEdit } from '../../platform/events.js';
import { sameJson } from '../../platform/json.js';
import { materializeNextTask } from '../../schedule/application/materialize-next-task.js';
import type { TaskRecord } from '../../schedule/application/ports.js';
import { assertAssignable } from './assignment-guard.js';
import { type ChoreView, choreView, requireChore } from './chore-view.js';
import type { ChoreRecord } from './ports.js';

export interface UpdateChoreInput {
  readonly householdId: string;
  readonly choreId: string;
  readonly chore: ChoreInput;
}

interface Resettlement {
  readonly chore: ChoreRecord;
  readonly openTask: TaskRecord | null;
}

interface ChangeSet {
  readonly recurrenceChanged: boolean;
  readonly assignmentChanged: boolean;
}

/**
 * Brings the open task back in line with the chore that just changed, so the
 * household is never left with a task the chore no longer describes — or with
 * none when it should have one.
 */
async function resettleOpenTask(
  deps: AppDeps,
  repos: Repositories,
  chore: ChoreRecord,
  openTask: TaskRecord | null,
  changes: ChangeSet,
): Promise<Resettlement> {
  if (chore.recurrence === null) {
    if (openTask !== null) await repos.tasks.deleteById(openTask.id);
    return { chore, openTask: null };
  }

  if (openTask === null) {
    const materialized = await materializeNextTask(deps, repos, chore);
    return { chore: materialized?.chore ?? chore, openTask: materialized?.task ?? null };
  }

  // Somebody spent points to hand this one over; the edit does not undo that.
  if (openTask.passedFromId !== null) return { chore, openTask };

  if (changes.recurrenceChanged) {
    // A new calendar, but the same turn: whoever owns the open task keeps it,
    // unless the rotation itself changed and is starting over anyway.
    await repos.tasks.deleteById(openTask.id);
    const materialized = await materializeNextTask(deps, repos, chore, {
      keepTurn: !changes.assignmentChanged,
    });
    return { chore: materialized?.chore ?? chore, openTask: materialized?.task ?? null };
  }

  if (changes.assignmentChanged) {
    // The date the household already expects stays, and so does the slot a
    // planned task covers; only the owner is redrawn.
    await repos.tasks.deleteById(openTask.id);
    const materialized = await materializeNextTask(deps, repos, chore, {
      dueOn: openTask.dueOn,
      scheduledDueOn: openTask.scheduledDueOn,
    });
    return { chore: materialized?.chore ?? chore, openTask: materialized?.task ?? null };
  }

  return { chore, openTask };
}

export async function updateChore(deps: AppDeps, input: UpdateChoreInput): Promise<ChoreView> {
  const { householdId, choreId, chore: values } = input;

  const view = await deps.transaction(async (repos): Promise<ChoreView> => {
    // Held for the whole edit, so an edit and a log of the same chore cannot
    // both decide what its one open task should be. The chore comes before its
    // tasks in the global lock order (household → membership → chore →
    // chore_log → task, spec §9) and this edit takes nothing before it.
    await repos.chores.lockById(choreId);
    const before = await requireChore(repos, householdId, choreId);
    await assertAssignable(repos, householdId, values.assignment);

    const changes: ChangeSet = {
      recurrenceChanged: !sameJson(before.recurrence, values.recurrence),
      assignmentChanged: !sameJson(before.assignment, values.assignment),
    };
    const openTask = await repos.tasks.findOpenByChore(before.id);

    const updated = await repos.chores.update(before.id, {
      name: values.name,
      iconKey: values.iconKey,
      area: values.area,
      points: values.points,
      recurrence: values.recurrence,
      assignment: values.assignment,
      reminderTime: values.reminderTime,
      // A new rotation starts from its first member, not mid-cycle.
      ...(changes.assignmentChanged ? { rotationCursor: 0, rotationAnchor: null } : {}),
    });
    if (updated === null) throw new Error(`Expected chore ${before.id} to survive its update`);

    const settled = await resettleOpenTask(deps, repos, updated, openTask, changes);
    const settledView = await choreView(repos, settled.chore);
    return { ...settledView, openTask: settled.openTask };
  });

  await publishEdit(deps.events, householdId, 'chore');
  return view;
}
