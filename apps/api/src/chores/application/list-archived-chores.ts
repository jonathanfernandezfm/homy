import type { AppDeps } from '../../platform/deps.js';
import type { ChoreView } from './chore-view.js';

export interface ListArchivedChoresInput {
  readonly householdId: string;
}

/**
 * The retired chores, most recently retired first — the second half of the
 * manage-chores screen, kept out of `listChores` so Home never pays for it.
 *
 * An archived chore has no open task by construction (`archiveChore` deletes
 * it), so the view reports `null` rather than asking the task table again. Who
 * logged it last is still worth having: it is the evidence that retiring it did
 * not erase its history.
 */
export async function listArchivedChores(
  deps: AppDeps,
  input: ListArchivedChoresInput,
): Promise<ChoreView[]> {
  const { repos } = deps;
  const chores = await repos.chores.listArchived(input.householdId);
  const lastLogs = await repos.logs.listLastByHousehold(input.householdId);
  const logByChore = new Map(lastLogs.map((log) => [log.choreId, log]));

  return chores.map((chore) => {
    const lastLog = logByChore.get(chore.id);
    return {
      chore,
      openTask: null,
      lastLog:
        lastLog === undefined
          ? null
          : { id: lastLog.id, memberId: lastLog.memberId, doneAt: lastLog.doneAt },
    };
  });
}
