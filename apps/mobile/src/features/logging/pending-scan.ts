import { choreAttemptKey, type LogAttemptSource, tokenAttemptKey } from './log-attempt';

/**
 * The sticker — or the widget tile — somebody opened before they were signed in.
 *
 * A printed QR is handed to whoever is in the kitchen, so the first person to
 * scan one may not have an account yet — and losing the chore they scanned
 * because the app sent them to sign in first would make the sticker feel broken.
 * So the token waits here, and is picked up once the session and the household
 * are settled.
 *
 * The whole reason this is a tiny state machine rather than a variable is the
 * word *once*. A token that can be taken twice logs the chore twice: the screen
 * that resumes it remounts on every navigation, React mounts effects twice in
 * development, and the API's duplicate guard only covers sixty seconds. So
 * taking is destructive, and the test for that is the only test here that really
 * matters.
 */

/**
 * How long a scanned sticker is worth resuming for.
 *
 * Long enough to make an account and come back, short enough that it is still
 * the same visit to the kitchen. Past it the token is dropped rather than
 * logged: somebody who scanned a jar, was asked to sign in and went to make
 * lunch should not be credited an hour later for a chore they walked away from.
 */
export const PENDING_SCAN_TTL_MS = 10 * 60 * 1_000;

/**
 * What is waiting to be logged: a sticker's token, or the chore id an Android
 * widget tile or an app-icon quick action named (`lib/deep-links.ts`). Both
 * arrive from outside the app and both end on the same success sheet, so both
 * wait in the same place.
 */
export type PendingLogTarget =
  | { readonly kind: 'token'; readonly token: string }
  | { readonly kind: 'chore'; readonly choreId: string };

/**
 * Identity of a waiting target, and deliberately the same string the attempt
 * store keys on (`log-attempt.ts`): what has already been sent and what is still
 * waiting have to be comparable, or the same chore is logged twice.
 */
export function pendingTargetKey(target: PendingLogTarget): string {
  return target.kind === 'token' ? tokenAttemptKey(target.token) : choreAttemptKey(target.choreId);
}

export interface ScannedSticker {
  readonly target: PendingLogTarget;
  /** How the log should be attributed once it is resumed. */
  readonly source: LogAttemptSource;
}

export interface PendingScan extends ScannedSticker {
  /** When it was first seen, in epoch ms. The wait runs from here. */
  readonly rememberedAt: number;
}

export interface PendingScanState {
  readonly pending: PendingScan | null;
}

export const noPendingScan: PendingScanState = { pending: null };

/**
 * Remembers one to resume later. The newest wins: somebody who scanned the
 * bathroom sticker and then tapped the kitchen tile meant the kitchen.
 */
export function rememberScan(
  state: PendingScanState,
  scan: ScannedSticker,
  now: number,
): PendingScanState {
  const current = state.pending;
  // Same target, same attribution: keep the object identity — and with it the
  // moment it was first seen. The screen that remembers it re-renders whenever
  // anything around it changes, and a timestamp refreshed on each of those would
  // make the window slide forward forever instead of running out.
  if (
    current !== null &&
    pendingTargetKey(current.target) === pendingTargetKey(scan.target) &&
    current.source === scan.source
  ) {
    return state;
  }
  return { pending: { ...scan, rememberedAt: now } };
}

export interface TakenScan {
  readonly state: PendingScanState;
  readonly taken: PendingScan | null;
}

/**
 * Hands the token over and forgets it in the same step. Never twice — and never
 * at all once it has been waiting longer than the window.
 *
 * A clock that moved backwards is not an expiry: the elapsed time comes out
 * negative, and refusing then would strand somebody whose device happened to
 * sync its time while they were signing in.
 */
export function takeScan(state: PendingScanState, now: number): TakenScan {
  const pending = state.pending;
  if (pending === null) return { state, taken: null };
  const waited = now - pending.rememberedAt;
  if (Number.isFinite(waited) && waited > PENDING_SCAN_TTL_MS) {
    return { state: noPendingScan, taken: null };
  }
  return { state: noPendingScan, taken: pending };
}

/**
 * Drops it unresumed — called when the person behind the session changes
 * (`features/session/identity.ts`). A token scanned by one member must never be
 * logged under the next one's name.
 */
export function forgetScan(state: PendingScanState): PendingScanState {
  return state.pending === null ? state : noPendingScan;
}
