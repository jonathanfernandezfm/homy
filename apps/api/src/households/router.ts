import { householdInputSchema, isDomainError, localTimeSchema } from '@hofy/domain';
import { z } from 'zod';
import { rateLimitKeyForIp } from '../platform/client-ip.js';
import {
  type AppDeps,
  JOIN_GLOBAL_KEY,
  JOIN_UNKNOWN_IP_KEY,
  type JoinLimits,
} from '../platform/deps.js';
import { rateLimited } from '../platform/errors.js';
import {
  authedProcedure,
  idSchema,
  memberProcedure,
  ownerProcedure,
  router,
} from '../platform/trpc.js';
import { createHousehold } from './application/create-household.js';
import { getHousehold } from './application/get-household.js';
import { joinHousehold } from './application/join-household.js';
import { leaveHousehold } from './application/leave-household.js';
import { listHouseholds } from './application/list-households.js';
import { listMembers } from './application/list-members.js';
import { regenerateInvite } from './application/regenerate-invite.js';
import { removeMember } from './application/remove-member.js';
import { updateHousehold } from './application/update-household.js';

/**
 * The three buckets a failed invite-code guess is counted against. Accounts are
 * free and codes live in group chats, so the per-user budget alone stops
 * nobody: an attacker signs up again, or spreads the guessing over many
 * accounts. The address and the global budget cover those two moves.
 *
 * All three counters live in this process's memory and reset when it restarts,
 * which is enough for the single-node MVP; a shared store is the roadmap item
 * that makes them hold across replicas and restarts (spec §9).
 *
 * The address bucket is keyed on the IPv6 /64 rather than the full address,
 * because one subscriber owns that whole prefix; better-auth keys its own
 * limits the same way, so both count one client as one client (spec §7).
 */
function joinLimitKeys(userId: string, clientIp: string | null) {
  return [
    { limiter: (limits: JoinLimits) => limits.byUser, key: userId },
    {
      limiter: (limits: JoinLimits) => limits.byIp,
      key: clientIp === null ? JOIN_UNKNOWN_IP_KEY : rateLimitKeyForIp(clientIp),
    },
    { limiter: (limits: JoinLimits) => limits.global, key: JOIN_GLOBAL_KEY },
  ];
}

type JoinLimitKeys = ReturnType<typeof joinLimitKeys>;

/** The longest wait any of the three buckets demands, or `null` when all agree. */
function refusalOf(deps: AppDeps, keys: JoinLimitKeys): number | null {
  const waits = keys
    .map(({ limiter, key }) => limiter(deps.limits).check(key))
    .filter((verdict) => !verdict.allowed)
    .map((verdict) => verdict.retryAfterMs);

  return waits.length === 0 ? null : Math.max(...waits);
}

function recordFailedGuess(deps: AppDeps, keys: JoinLimitKeys): void {
  for (const { limiter, key } of keys) limiter(deps.limits).record(key);
}

const MAX_STARTER_CHORES = 50;
const STREAK_THRESHOLD_MIN = 2;
const STREAK_THRESHOLD_MAX = 30;

const createInputSchema = householdInputSchema.extend({
  catalogKeys: z.array(z.string().min(1)).max(MAX_STARTER_CHORES).default([]),
});

const settingsSchema = z
  .object({
    name: householdInputSchema.shape.name,
    timezone: householdInputSchema.shape.timezone,
    streakThreshold: z.int().min(STREAK_THRESHOLD_MIN).max(STREAK_THRESHOLD_MAX),
    defaultReminderTime: localTimeSchema,
  })
  .partial();

export const householdsRouter = router({
  list: authedProcedure.query(({ ctx }) => listHouseholds(ctx.deps, { userId: ctx.userId })),

  create: authedProcedure
    .input(createInputSchema)
    .mutation(({ ctx, input }) => createHousehold(ctx.deps, { userId: ctx.userId, ...input })),

  join: authedProcedure
    .input(z.object({ code: z.string().min(1).max(32) }))
    .mutation(async ({ ctx, input }) => {
      // Guessing invite codes is the one brute-forceable door in the API. Only
      // wrong guesses are counted: a member joining a second household, or
      // tapping the same link twice, must never be pushed towards the limit.
      const keys = joinLimitKeys(ctx.userId, ctx.clientIp);
      const retryAfterMs = refusalOf(ctx.deps, keys);
      if (retryAfterMs !== null) throw rateLimited(retryAfterMs);

      try {
        return await joinHousehold(ctx.deps, { userId: ctx.userId, code: input.code });
      } catch (error) {
        // A code that is not a code and a code nobody holds are the same
        // failure to the caller, and count the same here.
        if (isDomainError(error) && error.reason === 'invalid_invite_code') {
          recordFailedGuess(ctx.deps, keys);
        }
        throw error;
      }
    }),

  get: memberProcedure.query(({ ctx, input }) =>
    getHousehold(ctx.deps, { householdId: input.householdId, member: ctx.member }),
  ),

  update: ownerProcedure
    .input(z.object({ patch: settingsSchema }))
    .mutation(({ ctx, input }) =>
      updateHousehold(ctx.deps, { householdId: input.householdId, patch: input.patch }),
    ),

  members: memberProcedure.query(({ ctx, input }) =>
    listMembers(ctx.deps, { householdId: input.householdId }),
  ),

  regenerateInvite: ownerProcedure.mutation(({ ctx, input }) =>
    regenerateInvite(ctx.deps, { householdId: input.householdId }),
  ),

  removeMember: ownerProcedure.input(z.object({ memberId: idSchema })).mutation(({ ctx, input }) =>
    removeMember(ctx.deps, {
      householdId: input.householdId,
      actorMemberId: ctx.member.id,
      memberId: input.memberId,
    }),
  ),

  leave: memberProcedure.mutation(({ ctx, input }) =>
    leaveHousehold(ctx.deps, { householdId: input.householdId, memberId: ctx.member.id }),
  ),
});
