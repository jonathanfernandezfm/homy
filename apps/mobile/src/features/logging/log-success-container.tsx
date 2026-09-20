import { useRouter } from 'expo-router';
import { type ReactElement, useCallback, useEffect, useRef } from 'react';
import { useLogAttemptStore } from '../../state/log-attempt-store';
import { LogSuccessSheet } from './log-success-sheet';

/**
 * The `/log-success` route: the success moment for a log started on Home or in
 * the scanner.
 *
 * It owns two decisions and nothing else. Where dismissing leaves the reader —
 * back where they tapped, or home if there is no back stack, which is what a
 * reloaded browser preview has. And when the moment is over: the attempt is
 * cleared on unmount rather than on the dismiss handler, so it is cleared however
 * the route was left — a swipe back, the Android back button, a notification tap
 * that navigated somewhere else entirely.
 */
export function LogSuccessContainer(): ReactElement | null {
  const router = useRouter();
  const attempt = useLogAttemptStore((state) => state.attempt);
  const release = useLogAttemptStore((state) => state.release);

  /**
   * The attempt this screen is showing, kept for the unmount.
   *
   * Clearing whatever happens to be in the slot would be wrong: a native screen
   * transition can finish after the next tile has already been tapped, and this
   * cleanup would then wipe a log that is in flight along with the optimistic
   * picture it is holding up (`releaseAttempt` in `log-attempt.ts`).
   */
  const shown = useRef<string | null>(null);
  if (attempt !== null) shown.current = attempt.id;

  useEffect(() => {
    return () => {
      release(shown.current);
    };
  }, [release]);

  /**
   * Reached with nothing to show: the browser preview was reloaded on this URL,
   * or the app was restored onto it. There is no moment to celebrate, so it
   * quietly becomes Home rather than an empty sheet.
   */
  useEffect(() => {
    if (attempt === null) router.replace('/');
  }, [attempt, router]);

  const dismiss = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }, [router]);

  return <LogSuccessSheet onDismiss={dismiss} />;
}
