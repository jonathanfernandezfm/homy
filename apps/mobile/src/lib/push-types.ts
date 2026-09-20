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
