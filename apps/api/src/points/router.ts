import { z } from 'zod';
import { idSchema, memberProcedure, router } from '../platform/trpc.js';
import { listBalances } from './application/list-balances.js';
import { listLedger } from './application/list-ledger.js';

const PAGE_SIZE_MAX = 100;

export const pointsRouter = router({
  balances: memberProcedure.query(({ ctx, input }) =>
    listBalances(ctx.deps, { householdId: input.householdId }),
  ),

  // A ledger is personal: the caller only ever reads their own entries.
  ledger: memberProcedure
    .input(
      z.object({
        cursor: idSchema.nullish(),
        limit: z.int().min(1).max(PAGE_SIZE_MAX).optional(),
      }),
    )
    .query(({ ctx, input }) =>
      listLedger(ctx.deps, {
        householdId: input.householdId,
        memberId: ctx.member.id,
        cursor: input.cursor,
        limit: input.limit,
      }),
    ),
});
