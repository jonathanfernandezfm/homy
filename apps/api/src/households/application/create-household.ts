import type { AppDeps, Repositories } from '../../platform/deps.js';
import { withFreshInviteCode } from './invite-code.js';
import type { HouseholdRecord, MemberRecord, SeedChore } from './ports.js';

export interface CreateHouseholdInput {
  readonly userId: string;
  readonly name: string;
  readonly timezone: string;
  /** Catalog keys picked during onboarding; unknown keys are ignored. */
  readonly catalogKeys: readonly string[];
}

export interface CreateHouseholdResult {
  readonly household: HouseholdRecord;
  readonly member: MemberRecord;
  readonly choresCreated: number;
}

function seedChores(deps: AppDeps, householdId: string, keys: readonly string[]): SeedChore[] {
  return keys.map((catalogKey, index) => ({
    id: deps.ids.next(),
    householdId,
    catalogKey,
    qrToken: deps.tokens.next(),
    sortOrder: index,
  }));
}

/**
 * Onboarding's first real step: a household, its creator as owner, and the
 * starter chores they ticked — all or nothing.
 *
 * Nothing is announced: until somebody joins, there is no other member who
 * could be watching the household change.
 */
export async function createHousehold(
  deps: AppDeps,
  input: CreateHouseholdInput,
): Promise<CreateHouseholdResult> {
  // The retry wraps the transaction, not a statement inside it: a failed
  // statement poisons a Postgres transaction, so a collision has to roll back.
  return withFreshInviteCode(deps.random, (inviteCode) =>
    deps.transaction(async (repos: Repositories) => {
      const household = await repos.households.insert({
        id: deps.ids.next(),
        name: input.name,
        timezone: input.timezone,
        inviteCode,
      });

      const member = await repos.members.insert({
        id: deps.ids.next(),
        householdId: household.id,
        userId: input.userId,
        role: 'owner',
        joinedAt: deps.clock.now(),
      });

      const choresCreated = await repos.chores.seedFromCatalog(
        seedChores(deps, household.id, input.catalogKeys),
      );

      return { household, member, choresCreated };
    }),
  );
}
