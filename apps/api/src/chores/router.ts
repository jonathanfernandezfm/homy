import { choreInputSchema } from '@homy/domain';
import { z } from 'zod';
import { idSchema, memberProcedure, router } from '../platform/trpc.js';
import { archiveChore } from './application/archive-chore.js';
import { createChore } from './application/create-chore.js';
import { getChore } from './application/get-chore.js';
import { listArchivedChores } from './application/list-archived-chores.js';
import { listChores } from './application/list-chores.js';
import { setFavorite } from './application/set-favorite.js';
import { unarchiveChore } from './application/unarchive-chore.js';
import { updateChore } from './application/update-chore.js';

const choreRef = z.object({ choreId: idSchema });

export const choresRouter = router({
  list: memberProcedure.query(({ ctx, input }) =>
    listChores(ctx.deps, { householdId: input.householdId }),
  ),

  listArchived: memberProcedure.query(({ ctx, input }) =>
    listArchivedChores(ctx.deps, { householdId: input.householdId }),
  ),

  get: memberProcedure
    .input(choreRef)
    .query(({ ctx, input }) =>
      getChore(ctx.deps, { householdId: input.householdId, choreId: input.choreId }),
    ),

  create: memberProcedure
    .input(choreInputSchema)
    .mutation(({ ctx, input }) =>
      createChore(ctx.deps, { householdId: input.householdId, chore: input }),
    ),

  update: memberProcedure
    .input(choreRef.extend(choreInputSchema.shape))
    .mutation(({ ctx, input }) =>
      updateChore(ctx.deps, {
        householdId: input.householdId,
        choreId: input.choreId,
        chore: input,
      }),
    ),

  archive: memberProcedure
    .input(choreRef)
    .mutation(({ ctx, input }) =>
      archiveChore(ctx.deps, { householdId: input.householdId, choreId: input.choreId }),
    ),

  unarchive: memberProcedure
    .input(choreRef)
    .mutation(({ ctx, input }) =>
      unarchiveChore(ctx.deps, { householdId: input.householdId, choreId: input.choreId }),
    ),

  setFavorite: memberProcedure
    .input(choreRef.extend({ isFavorite: z.boolean() }))
    .mutation(({ ctx, input }) =>
      setFavorite(ctx.deps, {
        householdId: input.householdId,
        choreId: input.choreId,
        isFavorite: input.isFavorite,
      }),
    ),
});
