import type { AppDeps } from '../../platform/deps.js';
import { publishEdit } from '../../platform/events.js';
import { type ChoreView, choreView, requireChore } from './chore-view.js';

export interface SetFavoriteInput {
  readonly householdId: string;
  readonly choreId: string;
  readonly isFavorite: boolean;
}

/**
 * Favorites float to the front of the quick-log grid; that is all this changes.
 * The flag belongs to the chore, not to a member, so the whole household's
 * grid reorders.
 */
export async function setFavorite(deps: AppDeps, input: SetFavoriteInput): Promise<ChoreView> {
  const view = await deps.transaction(async (repos) => {
    const chore = await requireChore(repos, input.householdId, input.choreId);
    const updated = await repos.chores.update(chore.id, { isFavorite: input.isFavorite });
    return choreView(repos, updated ?? chore);
  });

  await publishEdit(deps.events, input.householdId, 'chore');
  return view;
}
