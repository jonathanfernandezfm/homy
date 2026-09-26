import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { colors } from '../design/tokens';
import type {
  NotificationPayload,
  PushAddress,
  PushAvailability,
  PushPermission,
  PushTokenPlatform,
  Unsubscribe,
} from './push-types';
import type { ApiClient } from './trpc';

/**
 * Everything `expo-notifications` is allowed to be used for, in one place.
 *
 * The rest of the app talks to this module and never to the library, which buys
 * two things. The browser build gets `push.web.ts` instead — same exports,
 * honest answers — so the web bundle never imports a native-only module (the
 * `print-sheet.ts` / `.web.ts` pattern). And the parts that cannot be verified
 * on this machine at all (a real permission dialog, a token issued by Expo's
 * service, a notification actually arriving) are confined to one file, with
 * everything *around* them — which screen a payload opens, when to ask, what to
 * say — pure and tested next door.
 *
 * Nothing here decides anything. It reads the system, fetches a token, and
 * forwards taps.
 */

export const CAN_RECEIVE_PUSH = true;

/**
 * Known when the app is built: a phone build always has a notifications module,
 * and whether its server sends to it is Expo's business, not a setting. The
 * browser has to find out at runtime (`push.web.ts`).
 */
export const KNOWN_PUSH_AVAILABILITY: PushAvailability | null = 'available';

/**
 * The system dialog may be shown from anywhere — which is what lets the launch
 * path spend it on somebody who said yes to the primer.
 */
export const PUSH_PROMPT_NEEDS_TAP = false;

/** `Linking.openSettings()` opens this app's page in the system settings. */
export const CAN_OPEN_PUSH_SETTINGS = true;

/** Never asked on a phone (see `KNOWN_PUSH_AVAILABILITY`); here for parity. */
export async function readPushAvailability(_client: ApiClient): Promise<PushAvailability | null> {
  return 'available';
}

/**
 * The Android channel every Homy notification goes through.
 *
 * Android 8 and up requires one; without it a notification is posted to a
 * default channel the app does not control and cannot colour. It is also what
 * the config plugin's `defaultChannel` names, so a push that arrives before
 * `configurePush()` has run still lands somewhere sensible.
 */
export const NOTIFICATION_CHANNEL_ID = 'default';

/**
 * How a notification behaves while Homy is open.
 *
 * A banner and a line in the tray, and deliberately no sound and no badge: this
 * is a household chore tracker, and the product's own voice (spec §1) is a
 * gentle nudge. A phone that pings because somebody wiped a table is a phone
 * that gets Homy muted.
 *
 * Set at module scope because a notification can arrive before any component
 * has mounted.
 */
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

/** Which value `me.registerPushToken` should record for this device. */
export function pushPlatform(): PushTokenPlatform {
  return Platform.OS === 'ios' ? 'ios' : 'android';
}

function permissionOf(status: Notifications.NotificationPermissionsStatus): PushPermission {
  return { granted: status.granted, canAskAgain: status.canAskAgain };
}

/**
 * The channel, once per launch. Android only; a no-op elsewhere, and its own
 * failure is never worth a crash — a missing channel means a plainer
 * notification, not a broken app.
 */
export async function configurePush(): Promise<void> {
  if (Platform.OS !== 'android') return;
  try {
    await Notifications.setNotificationChannelAsync(NOTIFICATION_CHANNEL_ID, {
      name: 'Homy',
      importance: Notifications.AndroidImportance.DEFAULT,
      lightColor: colors.sage700,
      // Matches the handler above: quiet by default.
      sound: null,
    });
  } catch {
    // Reading the system is best-effort everywhere in this file.
  }
}

/** What the system currently allows, or `null` when it could not be read. */
export async function readPushPermission(): Promise<PushPermission | null> {
  try {
    return permissionOf(await Notifications.getPermissionsAsync());
  } catch {
    return null;
  }
}

/**
 * Puts the system dialog in front of the person. Spendable exactly once per
 * install, which is why `push-permission.ts` guards every call site.
 */
export async function requestPushPermission(): Promise<PushPermission | null> {
  try {
    return permissionOf(await Notifications.requestPermissionsAsync());
  } catch {
    return null;
  }
}

/**
 * The EAS project the Expo push service issues tokens against.
 *
 * A self-hoster who builds Homy through EAS gets this from their own project
 * config; a bare build has none, and `getExpoPushTokenAsync` refuses without
 * it. That refusal is honest and is surfaced as "no token" rather than being
 * retried forever — push through Expo's service genuinely needs an Expo
 * project, and spec §1 promises no *mandatory* third-party service except this
 * one.
 */
function projectId(): string | undefined {
  const easConfig = Constants.expoConfig?.extra?.eas;
  if (easConfig === null || typeof easConfig !== 'object') return undefined;
  const candidate = (easConfig as Record<string, unknown>).projectId;
  return typeof candidate === 'string' && candidate.length > 0 ? candidate : undefined;
}

/**
 * The Expo push token for this device, or `null`.
 *
 * `null` covers every reason it can fail — no project id, no network, Expo's
 * service down, a simulator with no push capability — and every one of them is
 * the same thing to the app: nothing to register right now, try again next
 * launch. A rejection here must never take a screen down with it.
 */
async function fetchPushToken(): Promise<string | null> {
  try {
    const token = await Notifications.getExpoPushTokenAsync({ projectId: projectId() });
    return token.data.length > 0 ? token.data : null;
  } catch {
    return null;
  }
}

/**
 * This device's Expo token, ready to be registered through
 * `me.registerPushToken`, or `null` when there is none (see `fetchPushToken`).
 */
export async function obtainPushAddress(client: ApiClient): Promise<PushAddress | null> {
  const token = await fetchPushToken();
  if (token === null) return null;
  return {
    id: token,
    register: async () => {
      await client.me.registerPushToken.mutate({ token, platform: pushPlatform() });
    },
  };
}

/**
 * Unregisters a token on sign-out. Throws what the API throws; the caller
 * decides that a failure must not stop anybody signing out.
 */
export async function releasePushAddress(client: ApiClient, id: string): Promise<void> {
  await client.me.unregisterPushToken.mutate({ token: id });
}

/**
 * Called when the *device* push token rotates — a reinstall, a restored backup,
 * an FCM refresh. The Expo token is derived from it, so the caller answers by
 * fetching a fresh one and registering it again.
 */
export function subscribeToTokenRotation(onRotated: () => void): Unsubscribe {
  const subscription = Notifications.addPushTokenListener(() => {
    onRotated();
  });
  return () => {
    subscription.remove();
  };
}

/**
 * Taps on a notification while the app is running.
 *
 * The payload is handed over raw and untrusted; `notification-route.ts` is what
 * decides whether it means anything.
 */
export function subscribeToNotificationTaps(
  onTapped: (payload: NotificationPayload) => void,
): Unsubscribe {
  const subscription = Notifications.addNotificationResponseReceivedListener((response) => {
    onTapped(response.notification.request.content.data);
  });
  return () => {
    subscription.remove();
  };
}

/**
 * The notification that opened the app from cold, if that is how it was opened.
 *
 * Read once and then cleared, so the same tap is not replayed on the next
 * launch — expo-notifications keeps the last response around until it is.
 */
export async function consumeInitialNotification(): Promise<NotificationPayload | null> {
  try {
    const response = await Notifications.getLastNotificationResponseAsync();
    if (response === null) return null;
    await Notifications.clearLastNotificationResponseAsync();
    return response.notification.request.content.data;
  } catch {
    return null;
  }
}
