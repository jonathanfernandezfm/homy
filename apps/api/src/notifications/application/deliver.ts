import type { AppDeps } from '../../platform/deps.js';
import { type ComposedNotification, composeNotification } from './composer.js';
import type {
  Notification,
  PushMessage,
  Recipient,
  WebPushMessage,
  WebPushSubscriptionRecord,
} from './ports.js';

/**
 * Browsers subscribed by these users, or none when Web Push is off. A listing
 * that fails is logged and treated as "no browsers": it must not take the
 * phones down with it.
 */
async function listBrowsers(
  deps: AppDeps,
  userIds: readonly string[],
): Promise<WebPushSubscriptionRecord[]> {
  // Off means off: without VAPID keys the table is not even read, so such a
  // deployment runs exactly the queries it always has.
  if (deps.webPush === null) return [];
  try {
    return await deps.repos.webPushSubscriptions.listForUsers(userIds);
  } catch (cause) {
    console.error('[web-push] could not list the browsers to notify', cause);
    return [];
  }
}

/**
 * Writes one notification per recipient in that recipient's own language and
 * hands every device it finds to its sender: Expo tokens to the push sender,
 * browser subscriptions to the Web Push sender, the same words to both.
 *
 * Recipients with no registered device are simply skipped — an unregistered
 * phone has nothing to deliver to — and a sender that fails is logged and
 * swallowed here, because nothing upstream may be undone for it (spec §5).
 * The two senders run side by side and fail on their own: a push service that
 * is down never keeps a phone quiet, and Expo being down never keeps a browser
 * quiet.
 */
export async function deliverNotifications(
  deps: AppDeps,
  recipients: readonly Recipient[],
  notify: (recipient: Recipient) => Notification,
): Promise<void> {
  if (recipients.length === 0) return;
  const userIds = recipients.map((recipient) => recipient.userId);
  const [devices, browsers] = await Promise.all([
    deps.repos.pushTokens.listForUsers(userIds),
    listBrowsers(deps, userIds),
  ]);
  if (devices.length === 0 && browsers.length === 0) return;

  const byUser = new Map(recipients.map((recipient) => [recipient.userId, recipient]));
  // Composed once per person and shared by every device they own, so a phone
  // and a browser can never disagree about what happened.
  const composed = new Map<string, ComposedNotification>();
  const composeFor = (userId: string): ComposedNotification | null => {
    const recipient = byUser.get(userId);
    if (recipient === undefined) return null;
    const known = composed.get(userId);
    if (known !== undefined) return known;
    const fresh = composeNotification(notify(recipient), recipient.locale);
    composed.set(userId, fresh);
    return fresh;
  };

  const messages: PushMessage[] = devices.flatMap((device) => {
    const notification = composeFor(device.userId);
    return notification === null ? [] : [{ token: device.token, ...notification }];
  });
  const webMessages: WebPushMessage[] = browsers.flatMap((browser) => {
    const notification = composeFor(browser.userId);
    if (notification === null) return [];
    const subscription = {
      endpoint: browser.endpoint,
      keys: { p256dh: browser.p256dh, auth: browser.auth },
    };
    return [{ subscription, ...notification }];
  });

  await Promise.all([sendToDevices(deps, messages), sendToBrowsers(deps, webMessages)]);
}

async function sendToDevices(deps: AppDeps, messages: readonly PushMessage[]): Promise<void> {
  if (messages.length === 0) return;
  try {
    await deps.push.send(messages);
  } catch (cause) {
    console.error('[push] could not deliver a batch of notifications', cause);
  }
}

async function sendToBrowsers(deps: AppDeps, messages: readonly WebPushMessage[]): Promise<void> {
  if (deps.webPush === null || messages.length === 0) return;
  try {
    await deps.webPush.send(messages);
  } catch (cause) {
    console.error('[web-push] could not deliver a batch of notifications', cause);
  }
}
