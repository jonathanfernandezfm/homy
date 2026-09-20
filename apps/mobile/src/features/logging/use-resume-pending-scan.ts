import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { usePendingScanStore } from '../../state/pending-scan-store';

/**
 * Picks up the sticker that was waiting for a session, once there is one.
 *
 * Called from Home, which is where the session gate sends somebody who has just
 * signed in and has a household — so by the time this runs, the two things a log
 * needs are both true. `ready` is `useGateReady()`: without it this would fire
 * while the gate is still deciding, on behalf of somebody who may be on their way
 * back to the sign-in screen.
 *
 * Taking the token empties the store, which is the whole safety property here
 * (`pending-scan.ts`): this effect re-runs on the very change it causes, and the
 * second pass finds nothing. A remount finds nothing either.
 */
export function useResumePendingScan(ready: boolean): void {
  const router = useRouter();
  const pending = usePendingScanStore((state) => state.pending);
  const take = usePendingScanStore((state) => state.take);

  useEffect(() => {
    if (!ready || pending === null) return;
    const scan = take();
    if (scan === null) return;
    // Pushed rather than replaced: Home stays underneath, so dismissing the
    // success sheet leaves somebody who has just signed up exactly where they
    // should be rather than on an empty stack.
    if (scan.target.kind === 'token') {
      router.push({
        pathname: '/q/[token]',
        params: { token: scan.target.token, source: scan.source },
      });
      return;
    }
    router.push({
      pathname: '/log/[choreId]',
      params: { choreId: scan.target.choreId, source: scan.source },
    });
  }, [pending, ready, router, take]);
}
