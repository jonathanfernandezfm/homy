import { householdInputSchema, localTimeSchema } from '@homy/domain';
import { z } from 'zod';
import { rateLimited } from '../platform/errors.js';
import { authedProcedure, memberProcedure, ownerProcedure, router } from '../platform/trpc.js';
import { createHousehold } from './application/create-household.js';
import { getHousehold } from './application/get-household.js';
import { joinHousehold } from './application/join-household.js';
import { leaveHousehold } from './application/leave-household.js';
import { listHouseholds } from './application/list-households.js';
import { listMembers } from './application/list-members.js';
import { regenerateInvite } from './application/regenerate-invite.js';
import { removeMember } from './application/remove-member.js';
import { updateHousehold } from './application/update-household.js';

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
    .mutation(({ ctx, input }) => {
      // Guessing invite codes is the one brute-forceable door in the API.
      const verdict = ctx.deps.limits.join.consume(ctx.userId);
      if (!verdict.allowed) throw rateLimited(verdict.retryAfterMs);
      return joinHousehold(ctx.deps, { userId: ctx.userId, code: input.code });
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

  removeMember: ownerProcedure
    .input(z.object({ memberId: z.string().min(1) }))
    .mutation(({ ctx, input }) =>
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
