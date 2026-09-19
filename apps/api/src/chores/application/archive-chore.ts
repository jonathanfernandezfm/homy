import type { AppDeps } from '../../platform/deps.js';
import { type ChoreView, choreView, requireChore } from './chore-view.js';

export interface ArchiveChoreInput {
  readonly householdId: string;
  readonly choreId: string;
}

/**
 * Archiving hides a chore without erasing its history: past logs, points and
 * stats stay exactly as they were, but nothing new can be logged against it and
 * its open task disappears from everyone's list.
 */
export async function archiveChore(deps: AppDeps, input: ArchiveChoreInput): Promise<ChoreView> {
  return deps.transaction(async (repos) => {
    const chore = await requireChore(repos, input.householdId, input.choreId);
    const archived = await repos.chores.update(chore.id, {
      archivedAt: chore.archivedAt ?? deps.clock.now(),
    });
    await repos.tasks.deleteOpenByChore(chore.id);

    const view = await choreView(repos, archived ?? chore);
    return { ...view, openTask: null };
  });
}
