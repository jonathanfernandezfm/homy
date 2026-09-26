import webpush from 'web-push';
import type { WebPushConfig } from '../../platform/config.js';
import type { WebPushMessage, WebPushSender } from '../application/ports.js';
import type { WebPushSubscription } from '../application/web-push-subscription.js';

/** The request options this sender sets; a subset of what `web-push` accepts. */
export interface WebPushRequestOptions {
  readonly vapidDetails: WebPushConfig;
  readonly TTL: number;
  readonly urgency: 'normal';
  readonly timeout: number;
}

/**
 * The slice of `web-push` this sender uses. Narrowing it keeps the network out
 * of the tests, as `ExpoPushClient` does: the real module satisfies it, and so
 * does a fake. A rejection carrying `statusCode` is the push service's answer.
 */
export interface WebPushClient {
  sendNotification(
    subscription: WebPushSubscription,
    payload: string,
    options: WebPushRequestOptions,
  ): Promise<unknown>;
}

export interface WebPushSenderOptions {
  readonly vapid: WebPushConfig;
  /** Injected in tests; the `web-push` library otherwise. */
  readonly client?: WebPushClient;
  /**
   * A subscription the push service says no longer exists — the user revoked
   * permission, cleared site data or removed the home-screen app. It is dead
   * for good, so it is dropped rather than retried forever.
   */
  readonly onGone?: (endpoint: string) => Promise<void>;
  readonly log?: (message: string, cause?: unknown) => void;
  /** How many requests may be in flight at once. */
  readonly concurrency?: number;
}

/**
 * How long a push service keeps a message for a browser that is offline.
 * Twelve hours: "Ana did the dishes" is still worth seeing the same evening,
 * and a reminder from yesterday is not.
 */
const TTL_SECONDS = 12 * 60 * 60;
/** A socket that hangs must not hold the batch behind it for minutes. */
const REQUEST_TIMEOUT_MS = 10_000;
/**
 * Households are small, so this is almost never reached; it is a ceiling so a
 * large fan-out can never open thousands of sockets at once.
 */
const DEFAULT_CONCURRENCY = 8;

/** 404 and 410 are the two answers RFC 8030 gives for a subscription that is gone. */
const GONE_STATUSES = new Set([404, 410]);

function statusOf(cause: unknown): number | null {
  if (typeof cause !== 'object' || cause === null || !('statusCode' in cause)) return null;
  return typeof cause.statusCode === 'number' ? cause.statusCode : null;
}

/**
 * The service's host, for the log: the full endpoint is a capability — anyone
 * holding it (and the keys) can push to that browser — so it is not printed.
 */
function serviceOf(endpoint: string): string {
  try {
    return new URL(endpoint).host;
  } catch {
    return '<unparseable endpoint>';
  }
}

/**
 * Standard Web Push (RFC 8030/8291/8292) for the web build: what reaches an
 * iPhone home-screen app, and any other browser that subscribed.
 *
 * Each message is encrypted and signed by `web-push` and sent on its own, a
 * few at a time. Every failure is logged and swallowed, exactly like the Expo
 * sender, because a chore was still logged even when nobody's browser lit up
 * (spec §5); only a 404/410 forgets the subscription.
 */
export function createWebPushSender(options: WebPushSenderOptions): WebPushSender {
  const log = options.log ?? ((message: string, cause?: unknown) => console.error(message, cause));
  const client: WebPushClient = options.client ?? webpush;
  const concurrency = Math.max(1, options.concurrency ?? DEFAULT_CONCURRENCY);
  const requestOptions: WebPushRequestOptions = {
    vapidDetails: options.vapid,
    TTL: TTL_SECONDS,
    urgency: 'normal',
    timeout: REQUEST_TIMEOUT_MS,
  };

  async function sendOne(message: WebPushMessage): Promise<void> {
    const { endpoint } = message.subscription;
    // Well under the 4 KB a push service guarantees: two short strings and ids.
    const payload = JSON.stringify({
      title: message.title,
      body: message.body,
      data: message.data,
    });
    try {
      await client.sendNotification(message.subscription, payload, requestOptions);
      return;
    } catch (cause) {
      const status = statusOf(cause);
      if (status === null || !GONE_STATUSES.has(status)) {
        log(
          `[web-push] ${serviceOf(endpoint)} refused a notification (${status ?? 'no answer'})`,
          cause,
        );
        return;
      }
    }
    try {
      await options.onGone?.(endpoint);
    } catch (cause) {
      log('[web-push] could not forget a subscription the push service retired', cause);
    }
  }

  return {
    publicKey: options.vapid.publicKey,
    send: async (messages: readonly WebPushMessage[]) => {
      for (let start = 0; start < messages.length; start += concurrency) {
        await Promise.all(messages.slice(start, start + concurrency).map(sendOne));
      }
    },
  };
}

/**
 * The line the API prints at boot about Web Push, next to the Expo one. Said
 * out loud for the same reason: a web app that never offers notifications
 * looks the same whether the keys are missing or something is broken.
 */
export function webPushDeliveryNotice(vapid: WebPushConfig | null): string {
  if (vapid === null) {
    return 'Web push: off — VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY and VAPID_SUBJECT are not set, so the web app cannot subscribe to notifications.';
  }
  // Neither key is printed: this log is the first thing pasted into an issue.
  return `Web push: vapid — VAPID keys are set (subject ${vapid.subject}), so the web app can subscribe and notifications are delivered through the browsers' push services.`;
}
