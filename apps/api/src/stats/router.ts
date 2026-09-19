import { localDateSchema } from '@homy/domain';
import { z } from 'zod';
import { memberProcedure, router } from '../platform/trpc.js';
import { summarizeStats } from './application/summarize-stats.js';

/**
 * `YYYY-MM-DD` as the client writes it, validated by the domain's own local-date
 * schema. Piped rather than used directly so the wire type stays a plain string:
 * `LocalDate` is a branded type the mobile app cannot construct by hand.
 */
const localDateInput = z.string().pipe(localDateSchema);

/**
 * `from` and `to` are local dates in the household's own timezone, both ends
 * included. Whether they make a period at all is decided by the use-case, which
 * is the only place that knows how long a period this API will read.
 */
const periodSchema = z.object({ from: localDateInput, to: localDateInput });

export const statsRouter = router({
  summary: memberProcedure.input(periodSchema).query(({ ctx, input }) =>
    summarizeStats(ctx.deps, {
      householdId: input.householdId,
      from: input.from,
      to: input.to,
    }),
  ),
});
