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
