import { isPublicSegment } from './gate-state';

/**
 * What the app does when a procedure answers `UNAUTHORIZED` (T7 follow-up).
 *
 * The session gate redirects on the *session*; this covers the other half. A
 * cookie can be revoked, expired or signed with a secret the server no longer
 * has, and better-auth's cached session says nothing about any of that — so the
 * first screen to fetch anything is where it surfaces, as a 401 in the middle
 * of an otherwise signed-in app.
 *
 * Three things have to happen, in this order: forget the dead session, forget
 * everything that belonged to the person behind it, and send them to the
 * sign-in screen.
 */

export interface UnauthorizedHandlerOptions {
  /** Clears the stored session. Failures are swallowed: the cookie is dead anyway. */
  readonly signOut: () => Promise<void>;
  /**
   * Drops the cached data and the active household of whoever was signed in
   * (`identity.ts`). Separate from `signOut` because better-auth owns the
   * session and knows nothing about the rest.
   */
  readonly forget: () => void;
  /** Navigates, replacing the current route. */
  readonly navigate: (href: '/welcome') => void;
  /** The current first route segment, read at the moment of the failure. */
  readonly currentSegment: () => string | undefined;
}

/**
 * One handler per app, shared by the query and mutation caches.
 *
 * A single batched request can fail three queries at once, and a session gate
 * mid-redirect can produce another: the closure collapses that burst into one
 * sign-out. It reopens once the sign-out has settled, so a *later*
 * `UNAUTHORIZED` — a second dead session, minutes later — is handled again.
 */
export function createUnauthorizedHandler(
  options: UnauthorizedHandlerOptions,
): () => Promise<void> {
  let inFlight: Promise<void> | null = null;

  return function handle(): Promise<void> {
    if (inFlight !== null) return inFlight;

    inFlight = (async () => {
      try {
        await options.signOut();
      } catch {
        // A sign-out that cannot reach the server still has to end in the
        // sign-in screen; that is the whole point of being here.
      }
      // Unconditional, and before the navigation: whether or not this route is
      // one we would leave, the previous person's data must not outlive their
      // session on this device.
      options.forget();
      // Somebody already on `(auth)` is where they need to be, and replacing
      // the route under them would throw away a half-typed password. The same
      // guard keeps `/_design` reachable with no API at all.
      if (!isPublicSegment(options.currentSegment())) options.navigate('/welcome');
    })().finally(() => {
      inFlight = null;
    });

    return inFlight;
  };
}
