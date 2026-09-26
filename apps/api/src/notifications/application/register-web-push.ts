import type { AppDeps } from '../../platform/deps.js';
import { AppError, badRequest } from '../../platform/errors.js';
import { isWebPushSubscription, type WebPushSubscription } from './web-push-subscription.js';

export interface WebPushConfigView {
  /** The VAPID key to pass as `applicationServerKey`, or `null` when Web Push is off. */
  readonly publicKey: string | null;
}

/**
 * What the web app needs before it asks the browser for a subscription. A
 * `null` key is the answer "this deployment does not do Web Push", so the app
 * can hide the switch instead of offering something that cannot work.
 */
export function getWebPushConfig(deps: AppDeps): WebPushConfigView {
  return { publicKey: deps.webPush?.publicKey ?? null };
}

export interface RegisterWebPushInput {
  readonly userId: string;
  readonly subscription: WebPushSubscription;
}

/**
 * Called whenever the web app starts with notifications allowed, so — like
 * `registerPushToken` — it is idempotent and lets the browser change hands.
 *
 * Refused outright without VAPID keys: a subscription stored then could never
 * be delivered to, and the browser's copy was made with a key this server does
 * not have. The endpoint is checked here, not only at the edge, because it is
 * the URL this API will later POST to (see `WEB_PUSH_SERVICE_HOSTS`).
 */
export async function registerWebPush(deps: AppDeps, input: RegisterWebPushInput): Promise<void> {
  if (deps.webPush === null) throw new AppError('PRECONDITION_FAILED', 'web_push_disabled');
  if (!isWebPushSubscription(input.subscription)) throw badRequest('invalid_push_subscription');

  await deps.repos.webPushSubscriptions.register({
    id: deps.ids.next(),
    userId: input.userId,
    endpoint: input.subscription.endpoint,
    p256dh: input.subscription.keys.p256dh,
    auth: input.subscription.keys.auth,
    now: deps.clock.now(),
  });
}

export interface UnregisterWebPushInput {
  readonly userId: string;
  readonly endpoint: string;
}

/**
 * Signing out, or switching notifications off. Allowed with Web Push off too —
 * an operator who removes the keys must not make signing out fail — and silent
 * about subscriptions that are not the caller's, or not there.
 */
export async function unregisterWebPush(
  deps: AppDeps,
  input: UnregisterWebPushInput,
): Promise<void> {
  await deps.repos.webPushSubscriptions.unregister(input.userId, input.endpoint);
}
