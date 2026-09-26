import type { AppDeps } from '../../platform/deps.js';
import { publishEdit } from '../../platform/events.js';
import { materializeNextTask } from '../../schedule/application/materialize-next-task.js';
import { type ChoreView, choreView, requireChore } from './chore-view.js';

export interface UnarchiveChoreInput {
  readonly householdId: string;
  readonly choreId: string;
}

/**
 * Brings a retired chore back. The mirror image of `archiveChore`: the chore
 * becomes visible again and, if it repeats, is given a fresh task due from
 * today — not from the day it was retired, because the weeks it spent archived
 * are not chores anybody owes.
 *
 * Idempotent, and that is what the chore lock is for: unarchiving twice — two
 * taps, a retried request — must not leave the chore with two open tasks, which
 * is the one invariant the schedule has (`materializeNextTask` requires the
 * caller to have cleared any open task first, so this one checks instead).
 */
export async function unarchiveChore(
  deps: AppDeps,
  input: UnarchiveChoreInput,
): Promise<ChoreView> {
  const view = await deps.transaction(async (repos): Promise<ChoreView> => {
    // `chore` before its `task` rows, and nothing before it (spec §9).
    await repos.chores.lockById(input.choreId);
    const chore = await requireChore(repos, input.householdId, input.choreId);

    const restored = (await repos.chores.update(chore.id, { archivedAt: null })) ?? chore;
    const existing = await repos.tasks.findOpenByChore(restored.id);
    if (existing !== null) return { ...(await choreView(repos, restored)), openTask: existing };

    const materialized = await materializeNextTask(deps, repos, restored);
    const restoredView = await choreView(repos, materialized?.chore ?? restored);
    return { ...restoredView, openTask: materialized?.task ?? null };
  });

  await publishEdit(deps.events, input.householdId, 'chore');
  return view;
}
