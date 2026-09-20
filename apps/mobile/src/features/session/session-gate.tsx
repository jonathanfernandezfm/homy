import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter, useSegments } from 'expo-router';
import { type ReactElement, type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { colors } from '../../design/tokens';
import { authClient } from '../../lib/auth-client';
import { API_URL } from '../../lib/env';
import { useTRPC } from '../../lib/trpc';
import { useHouseholdStore } from '../../state/household-store';
import { ConnectionScreen } from './connection-screen';
import { rememberRouteSegment } from './current-route';
import { GateReadyProvider } from './gate-ready';
import {
  type GateDecision,
  gateDecision,
  householdsStateOf,
  type SettledSession,
  sessionStateOf,
  stepIdentity,
  type WaitStage,
} from './gate-state';
import { forgetPreviousIdentity } from './identity';
import { scheduleWaitStages, waitKey } from './wait-clock';

export { useGateReady } from './gate-ready';
export { PUBLIC_SEGMENTS } from './gate-state';

/**
 * Decides which of the three route groups somebody belongs in, and draws
 * something honest while it cannot tell.
 *
 * All of the *rules* live in `gate-state.ts`; this component is the plumbing
 * around them — the session, the household list, the two timers that turn a long
 * wait into a retry screen, and the one side effect the list implies (pointing
 * the active-household store at a home this person is actually in).
 */
export function SessionGate({ children }: { children: ReactNode }): ReactElement | null {
  const { t } = useTranslation();
  const trpc = useTRPC();
  const router = useRouter();
  const queryClient = useQueryClient();
  const segments = useSegments();
  const path: readonly string[] = segments;
  const segment = path[0];

  // Left where the `UNAUTHORIZED` handler can read it: it runs from the query
  // cache, outside React, and must not replace the route under a half-typed
  // password on the sign-in screen.
  useEffect(() => {
    rememberRouteSegment(segment);
  }, [segment]);

  const session = authClient.useSession();
  const signedIn = session.data !== null && session.data !== undefined;
  const sessionState = sessionStateOf({
    signedIn,
    isPending: session.isPending,
    failure: session.error,
  });

  /**
   * The household list is what decides between onboarding and the tabs, so the
   * gate owns the query rather than a screen — and every screen that needs it
   * afterwards reads the same cache entry.
   */
  const households = useQuery({
    ...trpc.households.list.queryOptions(),
    enabled: signedIn,
    // Retrying here would multiply the gate's own waiting time by three before
    // the retry screen is ever reached.
    retry: false,
  });
  const householdsState = householdsStateOf({
    enabled: signedIn,
    isError: households.isError,
    count: households.data?.length,
  });

  const reconcile = useHouseholdStore((state) => state.reconcile);
  /**
   * The ids as one string, because the array is rebuilt on every render and an
   * effect keyed on its identity would run on every render too. Ids never
   * contain a comma (`platform/ids.ts`), so the join is reversible.
   */
  const householdKey =
    households.data === undefined ? null : households.data.map((entry) => entry.id).join(',');
  useEffect(() => {
    if (householdKey === null) return;
    // Somebody removed from the household they were last looking at must not
    // stay pointed at it (`household-store.ts`).
    reconcile(householdKey === '' ? [] : householdKey.split(','));
  }, [householdKey, reconcile]);

  /**
   * Nobody is signed in any more, so nothing of theirs may stay on the device.
   * The sign-out button and the `UNAUTHORIZED` handler both do this themselves;
   * this catches the ways a session can end that neither of them sees — an
   * expiry noticed on the next launch, a session revoked on another device.
   *
   * Only on the *transition*, which is what the ref is for: better-auth reports
   * "nobody is signed in" again after every refetch it makes while it holds no
   * session, and `stepIdentity` is where that is reasoned about and tested.
   */
  const settledSession = useRef<SettledSession | null>(null);
  useEffect(() => {
    const step = stepIdentity(settledSession.current, sessionState);
    settledSession.current = step.settled;
    if (step.forget) forgetPreviousIdentity(queryClient);
  }, [queryClient, sessionState]);

  const resolving = sessionState === 'pending' || (signedIn && householdsState === 'pending');
  const [wait, setWait] = useState<WaitStage>('quiet');
  /**
   * Counted, not derived: better-auth keeps `isPending` true across a refetch,
   * so a retry changes nothing about `resolving` and the timers below would
   * never be re-armed — leaving blank paper on screen until the request settled
   * on its own (`wait-clock.ts`).
   */
  const [attempt, setAttempt] = useState(0);

  /**
   * Two timers rather than an interval: the screen only changes twice, and a
   * ticking clock would re-render the whole tree four times a second for the
   * privilege of knowing the same three things.
   */
  const waitIdentity = waitKey({ resolving, attempt });
  useEffect(() => {
    setWait('quiet');
    // `null` is "nothing to wait for"; anything else is one attempt, and a new
    // attempt — a retry, even mid-wait — arms a fresh pair.
    if (waitIdentity === null) return;
    return scheduleWaitStages(setWait);
  }, [waitIdentity]);

  const retry = useCallback(() => {
    setWait('quiet');
    setAttempt((current) => current + 1);
    void session.refetch();
    if (signedIn) void households.refetch();
  }, [households, session, signedIn]);

  const decision: GateDecision = gateDecision({
    segment,
    session: sessionState,
    households: householdsState,
    wait,
  });

  /**
   * The redirect is imperative, and the screens below stay mounted through it.
   *
   * Both halves of that matter. `children` is the root `<Stack>`: swapping it
   * for a `<Redirect>` unmounts the only navigator in the app, so the
   * replacement never lands, the gate renders the same redirect again, and the
   * navigation state loops until React gives up with "maximum update depth
   * exceeded". Driving `replace` from an effect instead leaves the navigator in
   * place, and re-running it is bounded by the target actually changing.
   */
  const target = decision.kind === 'redirect' ? decision.href : null;
  useEffect(() => {
    if (target !== null) router.replace(target);
  }, [router, target]);

  /**
   * Whether what is underneath is the screen this person belongs on. While it
   * is not, the content is covered, made untouchable, and hidden from screen
   * readers — and `useGateReady()` lets a guarded screen hold its queries back
   * rather than firing them on behalf of somebody who may be signed out.
   */
  const ready = decision.kind === 'children';

  return (
    <>
      <View
        style={[styles.fill, ready ? null : styles.covered]}
        aria-hidden={!ready}
        accessibilityElementsHidden={!ready}
        importantForAccessibility={ready ? 'auto' : 'no-hide-descendants'}
      >
        <GateReadyProvider ready={ready}>{children}</GateReadyProvider>
      </View>
      {decision.kind === 'splash' || decision.kind === 'redirect' ? (
        // Blank paper rather than nothing at all: the splash screen is still up
        // behind it, and painting a real screen one frame before replacing it is
        // exactly the flash this avoids. A redirect gets the same cover, so the
        // screen somebody is being sent away from never shows.
        <View style={[StyleSheet.absoluteFill, styles.blank]} />
      ) : null}
      {decision.kind === 'loading' ? (
        <View style={StyleSheet.absoluteFill}>
          <ConnectionScreen
            variant="waiting"
            title={t('connection.loadingTitle')}
            body={t('connection.loadingBody')}
            retryLabel={t('common.retry')}
            onRetry={retry}
            testID="screen-connecting"
          />
        </View>
      ) : null}
      {decision.kind === 'unreachable' ? (
        <View style={StyleSheet.absoluteFill}>
          <ConnectionScreen
            variant="unreachable"
            title={t('connection.unreachableTitle')}
            caption={t('connection.unreachableCaption')}
            body={t('connection.unreachableBody', { url: API_URL })}
            retryLabel={t('common.retry')}
            onRetry={retry}
            testID="screen-unreachable"
          />
        </View>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  covered: {
    // In the style rather than as a prop: the `pointerEvents` prop is
    // deprecated, and a covered screen must not receive the tap that lands on
    // the overlay above it.
    pointerEvents: 'none',
  },
  blank: {
    backgroundColor: colors.paper,
  },
});
