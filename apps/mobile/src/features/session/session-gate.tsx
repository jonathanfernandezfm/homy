import { Redirect, useSegments } from 'expo-router';
import type { ReactElement, ReactNode } from 'react';
import { authClient } from '../../lib/auth-client';

/**
 * Decides which of the three route groups somebody belongs in:
 *
 * - no session            → `(auth)`
 * - session, no household → `(onboarding)`
 * - session and household → `(tabs)`
 *
 * It is deliberately a *redirect*, not a router push: a person who is signed
 * out has no back stack to return to, and one who signed in should not be able
 * to swipe back into the sign-in screen.
 *
 * T7 only knows about the first rule; the household rule arrives with T8, when
 * `households.list` exists on the client. Until then anybody signed in lands on
 * the tabs, which is what the placeholder screens need.
 */

/**
 * Routes that render without a session — and, just as importantly, without
 * *waiting* for one. `/_design` is the reason this matters: the gallery has to
 * come up with no API running at all, and a gate that waits for `get-session`
 * would leave it blank forever against an unreachable server.
 */
const PUBLIC_SEGMENTS = new Set(['(auth)', '_design', '_sitemap', '+not-found']);

export function SessionGate({ children }: { children: ReactNode }): ReactElement | null {
  const { data: session, isPending } = authClient.useSession();
  const segments = useSegments();
  const path: readonly string[] = segments;
  const firstSegment = path[0];

  const isPublic = firstSegment === undefined || PUBLIC_SEGMENTS.has(firstSegment);
  const signedIn = session !== null && session !== undefined;

  if (isPublic) {
    // The one redirect that still applies here: somebody already signed in has
    // no business on the sign-in screen.
    if (signedIn && firstSegment === '(auth)') return <Redirect href="/" />;
    return <>{children}</>;
  }

  // The splash screen is still showing while better-auth reads the keychain, so
  // drawing nothing is right — painting a screen and replacing it one frame
  // later is exactly the flash this avoids.
  if (isPending) return null;
  if (!signedIn) return <Redirect href="/welcome" />;

  return <>{children}</>;
}
