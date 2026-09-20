import { useGlobalSearchParams, useSegments } from 'expo-router';
import { useEffect, useRef } from 'react';
import { authClient } from '../../lib/auth-client';
import { useLogAttemptStore } from '../../state/log-attempt-store';
import { usePendingScanStore } from '../../state/pending-scan-store';
import { readScanTarget } from '../scan/scan-input';
import { sessionStateOf } from '../session/gate-state';
import { type AttemptedTokens, createAttemptedTokens } from './attempted-tokens';
import { readChoreLogTarget } from './chore-log-input';
import { pendingTargetKey, type ScannedSticker } from './pending-scan';

/**
 * Remembers a sticker — or a widget tile — somebody opened before they were
 * signed in, so it is not lost on the way to the sign-in screen.
 *
 * **Where this is mounted matters.** It is a sibling of `<SessionGate>` in
 * `app/_layout.tsx`, and it is mounted *after* it. React runs effects
 * bottom-up and siblings in tree order, so the gate's own effects — including
 * `forgetPreviousIdentity`, which clears exactly this store — have already run by
 * the time this one does. Put inside the gate, or on the `q/[token]` screen
 * itself, the token would be written first and wiped a moment later by the very
 * transition that makes it needed: the session settling as signed-out.
 *
 * It renders nothing. It reads the route, not a navigation event, so it is
 * equally right about a cold start from a sticker, a link tapped while the app
 * was already open, and the browser preview opened straight on `/q/<token>`.
 */
export function PendingScanCapture(): null {
  const segments = useSegments();
  const params = useGlobalSearchParams<{ token?: string; choreId?: string; source?: string }>();
  const remember = usePendingScanStore((state) => state.remember);

  const session = authClient.useSession();
  const signedIn = session.data !== null && session.data !== undefined;
  const sessionState = sessionStateOf({
    signedIn,
    isPending: session.isPending,
    failure: session.error,
  });

  /**
   * Every token this app has already sent to the API, recorded as the attempt
   * goes by rather than read back when it is needed — by then a sign-out has
   * cleared the attempt store (`attempted-tokens.ts`).
   */
  const attempted = useRef<AttemptedTokens>(createAttemptedTokens()).current;
  const attemptKey = useLogAttemptStore((state) => state.attempt?.target.key ?? null);
  // Declared before the capture below, so within one commit it is recorded
  // first: React runs a component's effects in the order they are written.
  useEffect(() => {
    attempted.record(attemptKey);
  }, [attempted, attemptKey]);

  const path: readonly string[] = segments;
  /** The two routes an outside link may open (`lib/native-intent.ts`). */
  const onStickerRoute = path[0] === 'q';
  const onWidgetRoute = path[0] === 'log';
  const token = params.token;
  const choreId = params.choreId;
  const source = params.source;

  useEffect(() => {
    // Only a settled "nobody is signed in" is worth remembering for. A pending
    // session is about to answer, and an unreachable one leaves the screen where
    // it is with a retry — in neither case is anything going anywhere.
    if (sessionState !== 'signed-out') return;

    // The same readers the two screens use, so something this app would refuse
    // is never stored and then resumed into a failure after somebody signs up.
    let waiting: ScannedSticker | null = null;
    if (onStickerRoute) {
      const reading = readScanTarget({ token, source });
      if (reading.kind === 'token') {
        waiting = { target: { kind: 'token', token: reading.token }, source: reading.source };
      }
    } else if (onWidgetRoute) {
      const reading = readChoreLogTarget({ choreId, source });
      if (reading.kind === 'chore') {
        waiting = { target: { kind: 'chore', choreId: reading.choreId }, source: reading.source };
      }
    }
    if (waiting === null) return;

    // One whose log has already been sent is not waiting for anything. The
    // session dying while its success sheet is open would otherwise queue it for
    // the next sign-in, and log the same chore twice minutes apart — far outside
    // the API's sixty-second duplicate guard (spec §3.1).
    if (attempted.has(pendingTargetKey(waiting.target))) return;
    remember(waiting);
  }, [attempted, choreId, onStickerRoute, onWidgetRoute, remember, sessionState, source, token]);

  return null;
}
