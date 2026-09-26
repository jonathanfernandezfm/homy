/**
 * The shapes the two halves of `push.ts` agree on.
 *
 * They live apart from both because the web half must not import the native
 * one — `expo-notifications` reaches for a native module that does not exist in
 * a browser bundle — and a shared type file is the only thing both can import
 * without dragging code across the platform line (same idea as
 * `features/stickers/print-sheet.ts` and its `.web.ts` twin).
 */

/** What the operating system says about notifications right now. */
export interface PushPermission {
  readonly granted: boolean;
  /** False once the person has refused in a way the system will not re-ask. */
  readonly canAskAgain: boolean;
}

/** The platforms `me.registerPushToken` accepts (`PUSH_PLATFORMS` on the API). */
export type PushTokenPlatform = 'ios' | 'android' | 'web';

/**
 * A tapped notification, reduced to the only part of it this app trusts: the
 * `data` bag the composer attached (spec §5). The title and the body were
 * already read by the person; the ids are what decide where they land.
 */
export type NotificationPayload = unknown;

/** Unsubscribes a listener. Safe to call twice. */
export type Unsubscribe = () => void;

/**
 * Whether this device can be nudged at all, and — when it cannot — which of
 * the honest reasons applies. Each one is a different sentence on screen:
 *
 * - `available`: a push implementation, a browser that has one, and a server
 *   that sends to it. The permission question is the only one left.
 * - `unsupported`: this browser has no Web Push (or no service worker — a
 *   development server, a page not served over HTTPS).
 * - `needs_home_screen`: Safari on an iPhone or iPad, in a tab. iOS only gives
 *   Web Push to a site that was added to the Home Screen and opened from there,
 *   so the fix is two taps away rather than impossible.
 * - `server_disabled`: the browser could, but this Homy server has no VAPID
 *   keys, so there is nothing it could send to.
 */
export type PushAvailability =
  | 'available'
  | 'unsupported'
  | 'needs_home_screen'
  | 'server_disabled';

/**
 * What this device is registered with the API under: the Expo push token on a
 * phone, the push service's endpoint URL in a browser.
 *
 * `id` is what the registration component compares to skip a redundant
 * registration, and what the sign-out path hands back to `releasePushAddress`.
 * `register` tells the API about it — idempotent on the server either way.
 */
export interface PushAddress {
  readonly id: string;
  readonly register: () => Promise<void>;
}
