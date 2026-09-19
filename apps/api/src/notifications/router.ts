import { z } from 'zod';
import { memberProcedure, router } from '../platform/trpc.js';
import { getPrefs, setPrefs } from './application/manage-prefs.js';

/** Each switch is optional: the settings screen sends only what the user flipped. */
const prefsPatchSchema = z
  .object({
    notifyActivity: z.boolean(),
    notifyReminders: z.boolean(),
    notifyFairness: z.boolean(),
    notifyKudos: z.boolean(),
  })
  .partial();

export const notificationsRouter = router({
  getPrefs: memberProcedure.query(({ ctx }) => getPrefs(ctx.deps, { memberId: ctx.member.id })),

  // Preferences live on the membership, so they are per household and only ever
  // the caller's own.
  setPrefs: memberProcedure
    .input(prefsPatchSchema)
    .mutation(({ ctx, input }) => setPrefs(ctx.deps, { memberId: ctx.member.id, patch: input })),
});
