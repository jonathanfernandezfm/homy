import { type InvalidateQueryFilters, skipToken, useQueryClient } from '@tanstack/react-query';
import { useSubscription } from '@trpc/tanstack-react-query';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import { useTRPC } from '../../lib/trpc';
import { LIVE_QUERY_PATHS, type LiveQueryPath, queryPathsFor } from './change-scopes';

type Trpc = ReturnType<typeof useTRPC>;

/**
 * Each live path as the filter that refetches it in every household at once —
 * by path rather than by household id, for the reason `use-logger.ts` gives: the
 * same member can be in more than one home, and a cached screen of the other one
 * is just as stale.
 *
 * A `Record` so adding a path to `LIVE_QUERY_PATHS` without saying how to
 * refetch it does not compile.
 */
function liveQueryFilters(trpc: Trpc): Readonly<Record<LiveQueryPath, InvalidateQueryFilters>> {
  return {
    'households.get': trpc.households.get.pathFilter(),
    'households.list': trpc.households.list.pathFilter(),
    'households.members': trpc.households.members.pathFilter(),
    'me.get': trpc.me.get.pathFilter(),
    'chores.list': trpc.chores.list.pathFilter(),
    'chores.listArchived': trpc.chores.listArchived.pathFilter(),
    'chores.get': trpc.chores.get.pathFilter(),
    'tasks.list': trpc.tasks.list.pathFilter(),
    'points.balances': trpc.points.balances.pathFilter(),
    'points.ledger': trpc.points.ledger.pathFilter(),
    'activity.feed': trpc.activity.feed.pathFilter(),
    'stats.summary': trpc.stats.summary.pathFilter(),
  };
}

/**
 * `inactive` (the iOS app switcher, an incoming call) counts as away, as it does
 * for `followAppFocus` in `lib/trpc.tsx`. `unknown` — what iOS can report before
 * the first transition — counts as here: the app is drawing, so it is on screen.
 */
function isForeground(state: AppStateStatus): boolean {
  return state !== 'background' && state !== 'inactive';
}

/** Whether the app is on screen now. React Native Web answers from page visibility. */
function useIsForeground(): boolean {
  const [foreground, setForeground] = useState(() => isForeground(AppState.currentState));

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      setForeground(isForeground(state));
    });
    return () => subscription.remove();
  }, []);

  return foreground;
}

/**
 * Keeps what the app shows for `householdId` current while somebody else in the
 * house changes it: listens to `realtime.events` and refetches whatever each
 * signal names (`change-scopes.ts`). `null` listens to nothing — nobody signed
 * in, or no household yet.
 *
 * Only while the app is in the foreground. A stream held open in the background
 * costs a connection and battery for screens nobody is looking at, and push
 * notifications already cover what happens meanwhile. Coming back opens a fresh
 * stream rather than reviving the old one.
 *
 * **Catching up.** Whatever changed while the stream was down — backgrounded,
 * or a dropped connection the event source reopened — was never signalled, so
 * every (re)connection after the first for a household refetches everything
 * once. The first one does not: the screens that just mounted are fetching
 * already, and asking again would only double the requests on every launch.
 */
export function useLiveHousehold(householdId: string | null): void {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const foreground = useIsForeground();
  const filters = useMemo(() => liveQueryFilters(trpc), [trpc]);

  const refetch = useCallback(
    (paths: readonly LiveQueryPath[]) => {
      for (const path of paths) void queryClient.invalidateQueries(filters[path]);
    },
    [filters, queryClient],
  );

  /**
   * The household the stream has connected for at least once since this hook
   * mounted, which is what makes the next connection a *re*connection. Switching
   * household starts over: that household's screens are mounting and fetching
   * already, exactly as on a launch.
   */
  const connectedFor = useRef<string | null>(null);

  useSubscription(
    trpc.realtime.events.subscriptionOptions(householdId === null ? skipToken : { householdId }, {
      enabled: householdId !== null && foreground,
      // Fires on every connection the stream makes, reconnections included.
      onStarted: () => {
        if (connectedFor.current === householdId) refetch(LIVE_QUERY_PATHS);
        connectedFor.current = householdId;
      },
      onData: (signal) => refetch(queryPathsFor(signal.scopes)),
      onConnectionStateChange: (state) => {
        // The server ended the stream, which it only does once this person is
        // no longer a member. Refetching `households.list` is what moves the
        // app off the household they were removed from (`household-store.ts`),
        // and the rest stops showing it.
        if (state.state === 'idle') refetch(LIVE_QUERY_PATHS);
      },
    }),
  );
}
