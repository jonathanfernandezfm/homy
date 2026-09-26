import type { ChoreInput } from '@homy/domain';
import type { AppDeps } from '../../platform/deps.js';
import { publishEdit } from '../../platform/events.js';
import { materializeNextTask } from '../../schedule/application/materialize-next-task.js';
import { assertAssignable } from './assignment-guard.js';
import type { ChoreView } from './chore-view.js';

export interface CreateChoreInput {
  readonly householdId: string;
  readonly chore: ChoreInput;
}

/**
 * A new chore gets its own sticker token and, when it repeats, its first task —
 * both in the same transaction, so a chore is never half-created.
 */
export async function createChore(deps: AppDeps, input: CreateChoreInput): Promise<ChoreView> {
  const { householdId, chore: values } = input;

  const view = await deps.transaction(async (repos): Promise<ChoreView> => {
    await assertAssignable(repos, householdId, values.assignment);

    const created = await repos.chores.insert({
      id: deps.ids.next(),
      householdId,
      name: values.name,
      iconKey: values.iconKey,
      area: values.area,
      points: values.points,
      qrToken: deps.tokens.next(),
      recurrence: values.recurrence,
      assignment: values.assignment,
      reminderTime: values.reminderTime,
      sortOrder: (await repos.chores.maxSortOrder(householdId)) + 1,
    });

    const materialized = await materializeNextTask(deps, repos, created);
    return {
      chore: materialized?.chore ?? created,
      openTask: materialized?.task ?? null,
      lastLog: null,
    };
  });

  await publishEdit(deps.events, householdId, 'chore');
  return view;
}
