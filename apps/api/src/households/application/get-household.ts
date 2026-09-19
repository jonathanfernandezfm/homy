import type { MembershipRole } from '../../platform/db/schema.js';
import type { AppDeps } from '../../platform/deps.js';
import { notFound } from '../../platform/errors.js';
import type { HouseholdRecord, MemberRecord } from './ports.js';

export interface GetHouseholdInput {
  readonly householdId: string;
  /** The caller's membership, already loaded by `memberProcedure`. */
  readonly member: MemberRecord;
}

export interface HouseholdView {
  readonly household: HouseholdRecord;
  readonly memberId: string;
  readonly role: MembershipRole;
  readonly memberCount: number;
}

export async function getHousehold(
  deps: AppDeps,
  input: GetHouseholdInput,
): Promise<HouseholdView> {
  const household = await deps.repos.households.findById(input.householdId);
  if (household === null) throw notFound('household_not_found');

  const active = await deps.repos.members.listActive(input.householdId);
  return {
    household,
    memberId: input.member.id,
    role: input.member.role,
    memberCount: active.length,
  };
}
