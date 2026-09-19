import { authErrorKey } from '../auth/auth-errors';

/**
 * The session gate's decision, as a pure function of what is known.
 *
 * Routing is the one piece of app-wide behaviour that is invisible until it is
 * wrong: a missed case is a blank screen or a redirect loop, and neither shows
 * up in a typecheck. So the rules live here, away from hooks and navigation,
 * where every combination can be enumerated in a test.
 *
 * `session-gate.tsx` is then only plumbing: read the session, read the household
 * list, keep track of how long the waiting has gone on, and render what
 * `gateDecision` returns.
 */

/**
 * Routes that render without a session — and, just as importantly, without
 * *waiting* for one. `/_design` is the reason this matters: the gallery has to
 * come up with no API running at all, and a gate that waits for `get-session`
 * would leave it blank forever against an unreachable server.
 */
export const PUBLIC_SEGMENTS: readonly string[] = ['(auth)', '_design', '_sitemap', '+not-found'];

/** The group that owns "create or join a household". */
export const ONBOARDING_SEGMENT = '(onboarding)';

export function isPublicSegment(segment: string | undefined): boolean {
  // No segment at all is the very first frame, before the router has resolved
  // the initial URL. Treating it as public keeps the splash on screen instead
  // of redirecting away from a route nobody has navigated to yet.
  return segment === undefined || PUBLIC_SEGMENTS.includes(segment);
}

/** How long a pending answer may stay on the splash before anything is drawn. */
export const QUIET_WAIT_MS = 900;
/**
 * How long the whole wait may last before the gate calls the server
 * unreachable. Generous, because a cold self-hosted API behind a slow link is
 * not broken — but finite, because a black-holed host never answers at all and
 * an app that waits forever simply looks dead (T7 follow-up).
 */
export const UNREACHABLE_AFTER_MS = 8_000;

/**
 * How long the current wait has been going on, in the only three lengths that
 * change what is drawn. The gate moves through them on timers started when the
 * wait begins; keeping it a stage rather than a millisecond count is what makes
 * every case here enumerable.
 */
export type WaitStage = 'quiet' | 'long' | 'expired';

/**
 * What is known about the better-auth session. `unreachable` is a *failed*
 * `get-session` — a refused connection, an unresolvable host — as opposed to a
 * successful answer saying nobody is signed in.
 */
export type SessionState = 'pending' | 'signed-in' | 'signed-out' | 'unreachable';

/**
 * What is known about `households.list`. `idle` is the state before the query is
 * allowed to run at all, which is every frame where nobody is signed in.
 */
export type HouseholdsState = 'idle' | 'pending' | 'error' | 'none' | 'some';

/** At and above this, the answer is about the server, not about the caller. */
const SERVER_ERROR_STATUS = 500;

export interface GateInput {
  /** First segment of the current route, e.g. `(tabs)`. */
  readonly segment: string | undefined;
  readonly session: SessionState;
  readonly households: HouseholdsState;
  readonly wait: WaitStage;
}

export type GateDecision =
  /** Render the route. */
  | { readonly kind: 'children' }
  /** Draw nothing: the splash screen is still the right picture. */
  | { readonly kind: 'splash' }
  /** Draw a calm "still loading" screen — the wait has become noticeable. */
  | { readonly kind: 'loading' }
  /** Draw the retry screen: nothing answered in time, or nothing answered at all. */
  | { readonly kind: 'unreachable' }
  | { readonly kind: 'redirect'; readonly href: '/welcome' | '/start' | '/' };

/**
 * Reads the better-auth session hook into one of the four states.
 *
 * `signedIn` wins over everything: a background refetch that fails while a
 * valid session is already in hand is not a reason to draw a retry screen, let
 * alone to sign somebody out.
 */
export function sessionStateOf(input: {
  readonly signedIn: boolean;
  readonly isPending: boolean;
  readonly failure: unknown;
}): SessionState {
  if (input.signedIn) return 'signed-in';
  if (input.isPending) return 'pending';
  if (input.failure !== null && input.failure !== undefined) {
    // Only a real answer means "nobody is signed in". A 401 or a 403 is one; a
    // request that never completed is not, and neither is a 5xx — a proxy's 502
    // while the API restarts says nothing about this person, and answering it
    // with the sign-in screen throws away a live session.
    const status = (input.failure as { status?: unknown }).status;
    if (typeof status === 'number' && status >= SERVER_ERROR_STATUS) return 'unreachable';
    return authErrorKey(input.failure) === 'unreachable' ? 'unreachable' : 'signed-out';
  }
  return 'signed-out';
}

/** Reads the `households.list` query into one of the five states. */
export function householdsStateOf(input: {
  /** False while nobody is signed in and the query is not allowed to run. */
  readonly enabled: boolean;
  readonly isError: boolean;
  /** `undefined` until the first successful answer. */
  readonly count: number | undefined;
}): HouseholdsState {
  if (!input.enabled) return 'idle';
  if (input.count !== undefined) return input.count > 0 ? 'some' : 'none';
  // An error with data already in hand is a failed refetch: the previous answer
  // is still the truth, so it is read above this line.
  if (input.isError) return 'error';
  return 'pending';
}

/** The three stages of waiting, by how long it has gone on. */
function waiting(wait: WaitStage): GateDecision {
  if (wait === 'quiet') return { kind: 'splash' };
  if (wait === 'long') return { kind: 'loading' };
  return { kind: 'unreachable' };
}

/**
 * Where somebody signed in belongs, once their household list is known — or
 * `null` while it is not.
 *
 * A failed list resolves to `/`: the tabs are where the retry screen is drawn,
 * and sending somebody to sign-in instead would blame them for a server that is
 * merely down.
 */
function homeFor(households: HouseholdsState): '/start' | '/' | null {
  if (households === 'none') return '/start';
  if (households === 'some' || households === 'error') return '/';
  return null;
}

/**
 * Which of the three route groups somebody belongs in:
 *
 * - no session            → `(auth)`
 * - session, no household → `(onboarding)`
 * - session and household → `(tabs)`
 *
 * Always a *redirect*, never a push: a person who is signed out has no back
 * stack to return to, and one who just signed in should not be able to swipe
 * back into the sign-in screen.
 */
export function gateDecision(input: GateInput): GateDecision {
  const { segment, session, households, wait } = input;

  if (isPublicSegment(segment)) {
    // The one redirect that applies to a public route: somebody already signed
    // in has no business on the sign-in screen. It waits for the household list
    // rather than bouncing through `/`, so the screen they land on is the right
    // one the first time.
    if (session === 'signed-in' && segment === '(auth)') {
      const href = homeFor(households);
      return href === null ? { kind: 'children' } : { kind: 'redirect', href };
    }
    // Welcome, sign-in and the gallery all work with the API down; refusing to
    // draw them would only hide the one screen that explains what to do next.
    return { kind: 'children' };
  }

  if (session === 'pending') return waiting(wait);
  if (session === 'unreachable') return { kind: 'unreachable' };
  if (session === 'signed-out') return { kind: 'redirect', href: '/welcome' };

  // Onboarding is reachable with or without a household: it is where a first
  // home is created, and later (T12) where an extra one is.
  if (segment === ONBOARDING_SEGMENT) return { kind: 'children' };

  if (households === 'some') return { kind: 'children' };
  if (households === 'none') return { kind: 'redirect', href: '/start' };
  // A failed list is not a signed-out session: the retry screen is honest about
  // it, where a bounce to sign-in would be a lie about what went wrong.
  if (households === 'error') return { kind: 'unreachable' };
  return waiting(wait);
}
