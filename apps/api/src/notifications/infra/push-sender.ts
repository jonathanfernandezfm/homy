import type { PushSender } from '../application/ports.js';
import { createConsolePushSender } from './console-push-sender.js';
import { createExpoPushSender } from './expo-push-sender.js';

export interface PushSenderOptions {
  /** `EXPO_ACCESS_TOKEN`; absent means this deployment pushes nowhere (spec §5). */
  readonly accessToken: string | null;
  /** Called with a token Expo has retired, so it can be forgotten. */
  readonly onDeviceNotRegistered: (token: string) => Promise<void>;
}

/**
 * Picks the sender a deployment gets. Self-hosting is meant to work with one
 * `docker compose up` and no third-party account (spec §1), so without an Expo
 * access token the API still composes every notification and writes it to the
 * log rather than refusing to start.
 */
export function createPushSender(options: PushSenderOptions): PushSender {
  if (options.accessToken === null) return createConsolePushSender();
  return createExpoPushSender({
    accessToken: options.accessToken,
    onDeviceNotRegistered: options.onDeviceNotRegistered,
  });
}

/**
 * The one line the API prints at boot, naming the sender it just picked.
 *
 * Without it, a deployment that delivers nothing looks exactly like one that
 * delivers everything: the app registers its push token, the API accepts it,
 * every notification is composed, and each one is written to the log instead of
 * being sent. That is the documented default (spec §5) — but it has to be said
 * out loud, once, where the operator is already looking.
 */
export function pushDeliveryNotice(accessToken: string | null): string {
  if (accessToken === null) {
    return 'Push sender: console — EXPO_ACCESS_TOKEN is not set, so notifications are only written to this log as `[push] …` lines and never reach a phone.';
  }
  // The token itself is never printed: this log is the first thing pasted into
  // an issue report.
  return 'Push sender: expo — EXPO_ACCESS_TOKEN is set, so notifications are delivered to devices through Expo.';
}
