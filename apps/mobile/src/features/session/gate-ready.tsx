import { createContext, type ReactElement, type ReactNode, useContext } from 'react';

/**
 * Whether the screens under the gate are the ones this person belongs on.
 *
 * The gate keeps the navigator mounted through a redirect (unmounting it is
 * what loops expo-router), so for a frame or two a guarded screen exists while
 * the gate is still deciding — or while it is on its way somewhere else. That
 * is fine for a placeholder and wrong for a screen that fetches: a query fired
 * in that window is a request on behalf of somebody who may be signed out, and
 * its `UNAUTHORIZED` would be treated as a revoked session.
 *
 * So a guarded screen asks first:
 *
 * ```ts
 * const ready = useGateReady();
 * const tasks = useQuery({ ...trpc.tasks.list.queryOptions({ householdId }), enabled: ready });
 * ```
 *
 * Nothing in T8 fetches below the gate; this is here for T9 onwards, and the
 * default is `false` so a screen rendered outside the gate — the `/_design`
 * gallery — never fetches either.
 */

const GateReadyContext = createContext(false);

export function GateReadyProvider({
  ready,
  children,
}: {
  ready: boolean;
  children: ReactNode;
}): ReactElement {
  return <GateReadyContext.Provider value={ready}>{children}</GateReadyContext.Provider>;
}

export function useGateReady(): boolean {
  return useContext(GateReadyContext);
}
