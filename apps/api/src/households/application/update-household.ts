import type { AppDeps } from '../../platform/deps.js';
import { notFound } from '../../platform/errors.js';
import { publishEdit } from '../../platform/events.js';
import type { HouseholdPatch, HouseholdRecord } from './ports.js';

export interface UpdateHouseholdInput {
  readonly householdId: string;
  readonly patch: HouseholdPatch;
}

export async function updateHousehold(
  deps: AppDeps,
  input: UpdateHouseholdInput,
): Promise<HouseholdRecord> {
  const updated = await deps.repos.households.update(input.householdId, input.patch);
  if (updated === null) throw notFound('household_not_found');
  await publishEdit(deps.events, updated.id, 'settings');
  return updated;
}
