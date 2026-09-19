import type { Repositories } from '../../platform/deps.js';
import { notFound } from '../../platform/errors.js';
import type { TaskRecord } from '../../schedule/application/ports.js';
import type { ChoreRecord } from './ports.js';

/** Who did this chore last, which is all the quick-log grid shows. */
export interface LastLogSummary {
  readonly id: string;
  readonly memberId: string;
  readonly doneAt: Date;
}

/** One chore as every chore procedure returns it. */
export interface ChoreView {
  readonly chore: ChoreRecord;
  readonly openTask: TaskRecord | null;
  readonly lastLog: LastLogSummary | null;
}

/** Reads a chore while proving it belongs to the household the caller is in. */
export async function requireChore(
  repos: Repositories,
  householdId: string,
  choreId: string,
): Promise<ChoreRecord> {
  const chore = await repos.chores.findById(choreId);
  // Same answer for "does not exist" and "is not yours": a chore id must not be
  // a way to learn about another household.
  if (chore === null || chore.householdId !== householdId) throw notFound('chore_not_found');
  return chore;
}

export async function choreView(repos: Repositories, chore: ChoreRecord): Promise<ChoreView> {
  const openTask = await repos.tasks.findOpenByChore(chore.id);
  const [lastLog] = await repos.logs.listRecentByChore(chore.id, 1);
  return {
    chore,
    openTask,
    lastLog:
      lastLog === undefined
        ? null
        : { id: lastLog.id, memberId: lastLog.memberId, doneAt: lastLog.doneAt },
  };
}
