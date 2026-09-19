import type { AppDeps } from '../../platform/deps.js';
import type { ChoreView } from './chore-view.js';

export interface ListChoresInput {
  readonly householdId: string;
}

/**
 * Everything the home screen needs in three queries: the active chores, the
 * open task of each, and who logged each one last. Favorites come first.
 */
export async function listChores(deps: AppDeps, input: ListChoresInput): Promise<ChoreView[]> {
  const { repos } = deps;
  const chores = await repos.chores.listActive(input.householdId);
  const openTasks = await repos.tasks.listOpen(input.householdId);
  const lastLogs = await repos.logs.listLastByHousehold(input.householdId);

  const taskByChore = new Map(openTasks.map((task) => [task.choreId, task]));
  const logByChore = new Map(lastLogs.map((log) => [log.choreId, log]));

  return chores.map((chore) => {
    const lastLog = logByChore.get(chore.id);
    return {
      chore,
      openTask: taskByChore.get(chore.id) ?? null,
      lastLog:
        lastLog === undefined
          ? null
          : { id: lastLog.id, memberId: lastLog.memberId, doneAt: lastLog.doneAt },
    };
  });
}
