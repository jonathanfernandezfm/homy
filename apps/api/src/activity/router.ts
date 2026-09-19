import { reactionEmojiSchema } from '@homy/domain';
import { z } from 'zod';
import { authedProcedure, idSchema, memberProcedure, router } from '../platform/trpc.js';
import { FEED_PAGE_SIZE, listFeed } from './application/list-feed.js';
import { reactToLog } from './application/react-to-log.js';

const PAGE_SIZE_MAX = 100;

export const activityRouter = router({
  feed: memberProcedure
    .input(
      z.object({
        cursor: idSchema.nullish(),
        limit: z.int().min(1).max(PAGE_SIZE_MAX).default(FEED_PAGE_SIZE),
      }),
    )
    .query(({ ctx, input }) =>
      listFeed(ctx.deps, {
        householdId: input.householdId,
        memberId: ctx.member.id,
        cursor: input.cursor,
        limit: input.limit,
      }),
    ),

  // A log id carries its own household, so membership is proven inside the
  // use-case and a stranger gets the same `NOT_FOUND` an unknown id gets (§9).
  react: authedProcedure
    .input(z.object({ logId: idSchema, emoji: reactionEmojiSchema.nullable() }))
    .mutation(({ ctx, input }) =>
      reactToLog(ctx.deps, { logId: input.logId, userId: ctx.userId, emoji: input.emoji }),
    ),
});
