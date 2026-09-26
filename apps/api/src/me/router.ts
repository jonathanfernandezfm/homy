import { avatarKeySchema, memberColorSchema } from '@homy/domain';
import { z } from 'zod';
import {
  registerPushToken,
  unregisterPushToken,
} from '../notifications/application/register-push-token.js';
import {
  getWebPushConfig,
  registerWebPush,
  unregisterWebPush,
} from '../notifications/application/register-web-push.js';
import { WEB_PUSH_ENDPOINT_MAX } from '../notifications/application/web-push-subscription.js';
import { PUSH_PLATFORMS } from '../platform/db/schema.js';
import { authedProcedure, router } from '../platform/trpc.js';
import { getMe } from './application/get-me.js';
import { updateMe } from './application/update-me.js';

const NAME_MAX = 40;
const LOCALES = ['en', 'es'] as const;
const PUSH_TOKEN_MAX = 256;

/**
 * An Expo push token is opaque to this API, so it is only checked for shape:
 * control characters are refused for the same reason ids are (spec §4).
 */
const pushTokenSchema = z
  .string()
  .min(1)
  .max(PUSH_TOKEN_MAX)
  .refine((value) => !/\p{Cc}/u.test(value), { message: 'must not contain control characters' });

/**
 * Only the shape is checked at the edge; whether the API may call the endpoint
 * and encrypt to the keys is the use-case's rule (`registerWebPush`), where it
 * answers with a reason the app can translate.
 */
const webPushField = (max: number) =>
  z
    .string()
    .min(1)
    .max(max)
    .refine((value) => !/\p{Cc}/u.test(value), { message: 'must not contain control characters' });

const WEB_PUSH_KEY_MAX = 128;

const webPushSubscriptionSchema = z.object({
  endpoint: webPushField(WEB_PUSH_ENDPOINT_MAX),
  keys: z.object({ p256dh: webPushField(WEB_PUSH_KEY_MAX), auth: webPushField(WEB_PUSH_KEY_MAX) }),
});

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

  registerPushToken: authedProcedure
    .input(z.object({ token: pushTokenSchema, platform: z.enum(PUSH_PLATFORMS) }))
    .mutation(({ ctx, input }) =>
      registerPushToken(ctx.deps, {
        userId: ctx.userId,
        token: input.token,
        platform: input.platform,
      }),
    ),

  unregisterPushToken: authedProcedure
    .input(z.object({ token: pushTokenSchema }))
    .mutation(({ ctx, input }) =>
      unregisterPushToken(ctx.deps, { userId: ctx.userId, token: input.token }),
    ),

  webPushConfig: authedProcedure.query(({ ctx }) => getWebPushConfig(ctx.deps)),

  registerWebPush: authedProcedure
    .input(webPushSubscriptionSchema)
    .mutation(({ ctx, input }) =>
      registerWebPush(ctx.deps, { userId: ctx.userId, subscription: input }),
    ),

  unregisterWebPush: authedProcedure
    .input(z.object({ endpoint: webPushField(WEB_PUSH_ENDPOINT_MAX) }))
    .mutation(({ ctx, input }) =>
      unregisterWebPush(ctx.deps, { userId: ctx.userId, endpoint: input.endpoint }),
    ),
});
