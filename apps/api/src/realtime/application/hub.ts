import type { EventHandler } from '../../platform/events.js';
import {
  type ChangeScope,
  type ChangeSignal,
  changeSignalOf,
  orderScopes,
} from './change-signal.js';

type Listener = (signal: ChangeSignal) => void;

/**
 * Where open realtime streams wait for their household to change. Fed by the
 * event bus, so it only ever hears about writes that already committed.
 *
 * It lives in this process's memory, which is enough while the API runs as a
 * single instance; a second instance would need a shared channel (Postgres
 * `LISTEN/NOTIFY` or Redis) between the bus and this hub.
 */
export interface RealtimeHub {
  /** Subscribe this to the event bus. */
  readonly relay: EventHandler;
  /**
   * The household's change signals, until `signal` aborts or the reader stops.
   * The listener exists from the first `next()` until the stream ends.
   */
  listen(householdId: string, signal?: AbortSignal): AsyncGenerator<ChangeSignal, void, undefined>;
  /** How many streams are open for the household; a closed one must let go. */
  listeners(householdId: string): number;
}

export function createRealtimeHub(): RealtimeHub {
  const byHousehold = new Map<string, Set<Listener>>();

  function add(householdId: string, listener: Listener): () => void {
    const listeners = byHousehold.get(householdId) ?? new Set<Listener>();
    listeners.add(listener);
    byHousehold.set(householdId, listeners);
    return () => {
      listeners.delete(listener);
      if (listeners.size === 0) byHousehold.delete(householdId);
    };
  }

  return {
    relay: (event) => {
      const change = changeSignalOf(event);
      for (const listener of byHousehold.get(change.householdId) ?? []) listener(change);
    },

    async *listen(householdId, signal) {
      if (signal?.aborted) return;

      // Changes a slow reader has not picked up yet are folded into one
      // pending set rather than queued: the reader only needs to know what to
      // refetch, and a stream that is not being read cannot grow without bound.
      const pending = new Set<ChangeScope>();
      let wake: (() => void) | null = null;
      const remove = add(householdId, (change) => {
        for (const scope of change.scopes) pending.add(scope);
        wake?.();
      });
      const onAbort = (): void => wake?.();
      signal?.addEventListener('abort', onAbort);

      try {
        while (signal?.aborted !== true) {
          if (pending.size > 0) {
            const scopes = orderScopes(pending);
            pending.clear();
            yield { householdId, scopes };
            continue;
          }
          await new Promise<void>((resolve) => {
            wake = resolve;
          });
          wake = null;
        }
      } finally {
        remove();
        signal?.removeEventListener('abort', onAbort);
      }
    },

    listeners: (householdId) => byHousehold.get(householdId)?.size ?? 0,
  };
}
