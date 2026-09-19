import type { AppDeps } from '../../platform/deps.js';
import { type ChoreView, choreView, requireChore } from './chore-view.js';

export interface GetChoreInput {
  readonly householdId: string;
  readonly choreId: string;
}

export async function getChore(deps: AppDeps, input: GetChoreInput): Promise<ChoreView> {
  const chore = await requireChore(deps.repos, input.householdId, input.choreId);
  return choreView(deps.repos, chore);
}
