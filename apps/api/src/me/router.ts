import { avatarKeySchema, memberColorSchema } from '@homy/domain';
import { z } from 'zod';
import { authedProcedure, router } from '../platform/trpc.js';
import { getMe } from './application/get-me.js';
import { updateMe } from './application/update-me.js';

const NAME_MAX = 40;
const LOCALES = ['en', 'es'] as const;

const profilePatchSchema = z
  .object({
    name: z.string().trim().min(1).max(NAME_MAX),
    avatarKey: avatarKeySchema,
    avatarColor: memberColorSchema,
    locale: z.enum(LOCALES),
  })
  .partial();

export const meRouter = router({
  get: authedProcedure.query(({ ctx }) => getMe(ctx.deps, { userId: ctx.userId })),

  update: authedProcedure
    .input(profilePatchSchema)
    .mutation(({ ctx, input }) => updateMe(ctx.deps, { userId: ctx.userId, patch: input })),
});
