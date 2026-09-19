import type { AppDeps } from '../../platform/deps.js';
import { composeNotification } from './composer.js';
import type { Notification, Recipient } from './ports.js';

/**
 * Writes one notification per recipient in that recipient's own language and
 * hands every device it finds to the sender in one go.
 *
 * Recipients with no registered device are simply skipped — an unregistered
 * phone has nothing to deliver to — and a sender that fails is logged and
 * swallowed here, because nothing upstream may be undone for it (spec §5).
 */
export async function deliverNotifications(
  deps: AppDeps,
  recipients: readonly Recipient[],
  notify: (recipient: Recipient) => Notification,
): Promise<void> {
  if (recipients.length === 0) return;
  const devices = await deps.repos.pushTokens.listForUsers(
    recipients.map((recipient) => recipient.userId),
  );
  if (devices.length === 0) return;

  const byUser = new Map(recipients.map((recipient) => [recipient.userId, recipient]));
  const messages = devices.flatMap((device) => {
    const recipient = byUser.get(device.userId);
    if (recipient === undefined) return [];
    return [{ token: device.token, ...composeNotification(notify(recipient), recipient.locale) }];
  });

  try {
    await deps.push.send(messages);
  } catch (cause) {
    console.error('[push] could not deliver a batch of notifications', cause);
  }
}
