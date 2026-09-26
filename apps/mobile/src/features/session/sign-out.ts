import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { authClient } from '../../lib/auth-client';
import { releasePushAddress } from '../../lib/push';
import { useTRPCClient } from '../../lib/trpc';
import { currentPushToken, forgetPushToken } from '../notifications/push-registration';
import { forgetPreviousIdentity } from './identity';

/**
 * Leaving, deliberately: the sign-out button on the Home base tab.
 *
 * Four things have to happen, and the order is the whole of the correctness:
 *
 * 1. **Unregister this device's push address first** (the Expo token, or in a
 *    browser the Web Push endpoint, whose subscription is dropped too), while
 *    the session is still alive — it is an authenticated call, and after step
 *    2 it would be refused.
 *    Skipping it leaves the phone receiving nudges about a household the person
 *    who just signed out can no longer open. It is best-effort: a phone with no
 *    network still has to be able to sign out.
 * 2. `authClient.signOut()`, which revokes the session server-side and clears
 *    the stored cookie.
 * 3. `forgetPreviousIdentity`, which drops the cache, the active household, the
 *    draft and any pending sticker (T8 convention — every departure goes
 *    through it).
 * 4. Only then the navigation, so no screen re-renders against half-dropped
 *    state on the way out.
 *
 * Latched with a ref rather than the pending flag: the button stays live
 * between the answer and the navigation, and a second tap in that window would
 * run the whole sequence again against a session that no longer exists.
 */
export interface SignOutHandle {
  readonly signOut: () => void;
  readonly pending: boolean;
}

export function useSignOut(): SignOutHandle {
  const router = useRouter();
  const queryClient = useQueryClient();
  const client = useTRPCClient();
  const busy = useRef(false);
  const [pending, setPending] = useState(false);

  const signOut = useCallback(() => {
    if (busy.current) return;
    busy.current = true;
    setPending(true);

    void (async () => {
      const token = currentPushToken();
      if (token !== null) {
        try {
          await releasePushAddress(client, token);
        } catch {
          // The session may already be dead, or the device offline. The token
          // is forgotten locally either way; the API moves it to whoever signs
          // in on this device next (`register-push-token.ts`).
        }
      }
      forgetPushToken();

      try {
        await authClient.signOut();
      } catch {
        // A sign-out that cannot reach the server still has to end at the
        // welcome screen — the same reasoning as the `UNAUTHORIZED` handler.
      }

      forgetPreviousIdentity(queryClient);
      // The latch is not released: this route is on its way out, and there is
      // nothing left to sign out of.
      router.replace('/welcome');
    })();
  }, [client, queryClient, router]);

  return { signOut, pending };
}
