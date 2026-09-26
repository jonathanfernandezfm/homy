import type { PushAvailability } from '../../lib/push-types';
import type { NotificationIntent } from '../onboarding/notification-intent';

/**
 * Whether this build and this device can be nudged, and what to say when they
 * cannot.
 *
 * The same five-case shape as the scanner (`features/scan/camera-support.ts`),
 * for the same reason: "there is no push here" (a browser without it), "the system has not
 * been asked yet", and "somebody said no and the system will not ask again" are
 * three different sentences, and telling a browser user to check their phone
 * settings is how an app stops being believed.
 *
 * Pure, so every combination is enumerable in a test — including the ones a
 * Windows machine with no Android SDK can never reach for real.
 */

export type PushState =
  /**
   * Nothing to ask for on this device: a browser without Web Push, an iPhone
   * tab, a server with Web Push off (`PushAvailability` says which).
   */
  | 'unsupported'
  /** The permission has not been read back yet. */
  | 'checking'
  /** Not granted, but the system will still ask. */
  | 'askable'
  /** Refused for good; only the operating system's settings can change it. */
  | 'blocked'
  | 'granted';

export interface PushSupport {
  /** Whether a notifications module exists at all on this platform. */
  readonly capable: boolean;
  /** `null` until the permission has been read. */
  readonly permission: {
    readonly granted: boolean;
    /** False once the person has refused in a way the system will not re-ask. */
    readonly canAskAgain: boolean;
  } | null;
}

export function pushState(support: PushSupport): PushState {
  if (!support.capable) return 'unsupported';
  if (support.permission === null) return 'checking';
  if (support.permission.granted) return 'granted';
  return support.permission.canAskAgain ? 'askable' : 'blocked';
}

/**
 * `pushState` for a device whose availability may still be unknown — a browser
 * finds out at runtime (`lib/push.web.ts`), a phone knows from the start. Until
 * it is known there is nothing to say but "checking".
 */
export function pushStateFor(
  availability: PushAvailability | null,
  permission: PushSupport['permission'],
): PushState {
  if (availability === null) return 'checking';
  return pushState({ capable: availability === 'available', permission });
}

/**
 * Whether the app may put the system permission dialog in front of somebody
 * *without* being asked to, on launch.
 *
 * Only after they said yes to the primer, and only while the system has not
 * been asked yet. That is the whole point of the primer existing (spec §6, and
 * `features/onboarding/notification-intent.ts`): the OS prompt can be shown
 * once per install, so it is spent on somebody who has already said they want
 * nudges. A "not now" in the primer is revisited from the settings screen, by
 * an explicit tap, where a spent system prompt could not be.
 *
 * Never in a browser (`promptNeedsTap`): Safari only shows the prompt from
 * inside a tap, and a site that asks on load is one people learn to block. On
 * the web the primer's own "yes" asks, because that *is* a tap.
 */
export function shouldAskOnLaunch(
  state: PushState,
  intent: NotificationIntent | null,
  promptNeedsTap: boolean,
): boolean {
  return !promptNeedsTap && state === 'askable' && intent === 'accepted';
}

/**
 * Whether there is a token to fetch and register right now.
 *
 * Independent of the primer answer: a permission that is already granted was
 * granted by the person themselves, and a device that would receive nudges but
 * is not registered for them is simply broken.
 */
export function canRegisterToken(state: PushState): boolean {
  return state === 'granted';
}

/**
 * What the settings screen offers next.
 *
 * `ask` is a button that spends the system prompt; `settings` sends them to the
 * OS, which is the only thing that can undo a refusal; `none` is for a state
 * with nothing to do — already on, still reading, nothing to ask for — and for
 * a refusal in a browser, which a page cannot open the settings for
 * (`canOpenSettings`), so the words have to do it.
 */
export type PushAction = 'ask' | 'settings' | 'none';

export function pushAction(state: PushState, canOpenSettings: boolean): PushAction {
  if (state === 'askable') return 'ask';
  if (state === 'blocked') return canOpenSettings ? 'settings' : 'none';
  return 'none';
}
