import type {
  NotificationPayload,
  PushPermission,
  PushTokenPlatform,
  Unsubscribe,
} from './push-types';

/**
 * Push, in a browser: there is none.
 *
 * Not "there might not be" — deliberately none, exactly like printing on a
 * device (`features/stickers/print-sheet.ts`). Homy's nudges travel through
 * Expo's push service to a built app; the web preview is a development and
 * verification surface (spec §8), it has no Expo push token, and the API's
 * `PUSH_PLATFORMS` entry for `web` exists for a future the MVP does not ship.
 *
 * Pretending otherwise would be worse than the honest sentence the settings
 * screen shows: a browser that asks for the Notification permission and then
 * never buzzes has taken something and given nothing back.
 *
 * The two files are each other's mirror: same exports, same shapes.
 */

export const CAN_RECEIVE_PUSH = false;

export const NOTIFICATION_CHANNEL_ID = 'default';

export function pushPlatform(): PushTokenPlatform {
  return 'web';
}

export async function configurePush(): Promise<void> {
  // Nothing to configure.
}

export async function readPushPermission(): Promise<PushPermission | null> {
  return null;
}

export async function requestPushPermission(): Promise<PushPermission | null> {
  return null;
}

export async function fetchPushToken(): Promise<string | null> {
  return null;
}

export function subscribeToTokenRotation(_onRotated: () => void): Unsubscribe {
  return () => {
    // No token, so nothing ever rotates.
  };
}

export function subscribeToNotificationTaps(
  _onTapped: (payload: NotificationPayload) => void,
): Unsubscribe {
  return () => {
    // No notifications, so nothing is ever tapped.
  };
}

export async function consumeInitialNotification(): Promise<NotificationPayload | null> {
  return null;
}
