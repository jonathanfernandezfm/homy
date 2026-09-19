import type { AppDeps } from '../../platform/deps.js';
import type { HouseholdSummary } from './ports.js';

export interface ListHouseholdsInput {
  readonly userId: string;
}

/** Everything the household switcher needs, oldest membership first. */
export function listHouseholds(
  deps: AppDeps,
  input: ListHouseholdsInput,
): Promise<HouseholdSummary[]> {
  return deps.repos.households.listForUser(input.userId);
}
