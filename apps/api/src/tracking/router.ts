import { logSourceSchema } from '@homy/domain';
import { z } from 'zod';
import { authedProcedure, router } from '../platform/trpc.js';
import { logByQr } from './application/log-by-qr.js';
import { logChore } from './application/log-chore.js';
import { undoLog } from './application/undo-log.js';

const QR_TOKEN_MAX = 256;

/**
 * Logging is reached by chore id, sticker token or log id — each of which names
 * its own household — so these procedures prove membership themselves instead
 * of trusting a `householdId` from the caller.
 */
export const trackingRouter = router({
  log: authedProcedure
    .input(
      z.object({
        choreId: z.string().min(1),
        source: logSourceSchema,
        doneAt: z.date().nullish(),
      }),
    )
    .mutation(({ ctx, input }) =>
      logChore(ctx.deps, {
        choreId: input.choreId,
        userId: ctx.userId,
        source: input.source,
        doneAt: input.doneAt,
      }),
    ),

  logByQr: authedProcedure
    .input(z.object({ token: z.string().min(1).max(QR_TOKEN_MAX), source: logSourceSchema }))
    .mutation(({ ctx, input }) =>
      logByQr(ctx.deps, { token: input.token, userId: ctx.userId, source: input.source }),
    ),

  undo: authedProcedure
    .input(z.object({ logId: z.string().min(1) }))
    .mutation(({ ctx, input }) => undoLog(ctx.deps, { logId: input.logId, userId: ctx.userId })),
});
