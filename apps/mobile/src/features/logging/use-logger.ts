import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useCallback, useRef } from 'react';
import { reasonOf, useTRPC } from '../../lib/trpc';
import { useLogAttemptStore } from '../../state/log-attempt-store';
import { choreAttemptKey, type LogAttemptSource, outcomeOf, tokenAttemptKey } from './log-attempt';

/**
 * Logging, for every screen that can start one: a tile on Home, a task in Today,
 * a scanned sticker, a link opened from outside.
 *
 * All four go through the same three steps — take the attempt slot, send the
 * call, put the answer in the store — so that the optimistic picture, the
 * duplicate-tap guard and the success sheet behave identically no matter which
 * door the log came in through. The caller's only job is to navigate.
 *
 * Nothing here is cancelled on unmount: `mutateAsync` outlives the component,
 * and the answer lands in the store rather than in component state. That is
 * deliberate — the sheet is on a different route from the tile that started the
 * log, and a log that was written must be reported even if the person navigated
 * away from where they started it.
 */

export interface LogChoreTarget {
  readonly choreId: string;
  /** As stored (`chore.<key>` for a catalog chore). */
  readonly choreName: string;
  readonly points: number;
  /** The open task this completes, if it closes one. */
  readonly taskId: string | null;
}

export interface Logger {
  /**
   * `false` when the tap was swallowed because a log is already in flight — the
   * caller must not navigate to the success sheet either.
   */
  readonly logChore: (target: LogChoreTarget) => boolean;
  readonly logToken: (token: string, source: LogAttemptSource) => boolean;
  /**
   * The same call as `logChore`, for a door that arrived carrying only an id: an
   * Android widget tile or an app-icon quick action. Nothing is promised while
   * it is in flight, because nothing is known — the name and the points come
   * back with the answer, exactly as they do for a sticker.
   */
  readonly logChoreById: (choreId: string, source: LogAttemptSource) => boolean;
  readonly undo: () => void;
}

export function useLogger(): Logger {
  const trpc = useTRPC();
  const queryClient = useQueryClient();

  const begin = useLogAttemptStore((state) => state.begin);
  const complete = useLogAttemptStore((state) => state.complete);
  const fail = useLogAttemptStore((state) => state.fail);
  const undone = useLogAttemptStore((state) => state.undone);
  const startUndo = useLogAttemptStore((state) => state.startUndo);
  const refuseUndo = useLogAttemptStore((state) => state.refuseUndo);

  const logMutation = useMutation(trpc.tracking.log.mutationOptions());
  const logByQrMutation = useMutation(trpc.tracking.logByQr.mutationOptions());
  const undoMutation = useMutation(trpc.tracking.undo.mutationOptions());

  /**
   * Everything a log or an undo can have changed, across every household —
   * Stats included: its totals, charts and streaks are all counted from logs.
   *
   * By path rather than by household id on purpose: a sticker can belong to
   * another home the reader is also in, and invalidating only the one they happen
   * to be looking at would leave that other home showing a task that is done.
   */
  const refresh = useCallback(() => {
    void queryClient.invalidateQueries(trpc.tasks.list.pathFilter());
    void queryClient.invalidateQueries(trpc.chores.list.pathFilter());
    void queryClient.invalidateQueries(trpc.points.balances.pathFilter());
    void queryClient.invalidateQueries(trpc.activity.feed.pathFilter());
    void queryClient.invalidateQueries(trpc.stats.summary.pathFilter());
  }, [
    queryClient,
    trpc.activity.feed,
    trpc.chores.list,
    trpc.points.balances,
    trpc.stats.summary,
    trpc.tasks.list,
  ]);

  /**
   * The stored name of a chore this build already knows about, for a sticker that
   * only carried a token. Read straight out of the cache rather than fetched: the
   * sheet is already on screen, and a request for one string would make the
   * success moment wait.
   */
  const cachedChoreName = useCallback(
    (householdId: string, choreId: string): string | null => {
      const chores = queryClient.getQueryData(trpc.chores.list.queryKey({ householdId }));
      return chores?.find((entry) => entry.chore.id === choreId)?.chore.name ?? null;
    },
    [queryClient, trpc.chores.list],
  );

  const logChore = useCallback(
    (target: LogChoreTarget): boolean => {
      const key = choreAttemptKey(target.choreId);
      const accepted = begin({
        key,
        choreId: target.choreId,
        token: null,
        choreName: target.choreName,
        points: target.points,
        taskId: target.taskId,
        source: 'app',
      });
      if (!accepted) return false;

      void (async () => {
        try {
          const result = await logMutation.mutateAsync({ choreId: target.choreId, source: 'app' });
          complete(key, outcomeOf(result, target.choreName, Date.now()));
          refresh();
        } catch (error) {
          // No compensating write to make: nothing was changed on the server, and
          // the optimistic picture is derived from the attempt, which is now
          // `failed` (`log-attempt.ts`).
          fail(key, reasonOf(error));
          // Refreshed anyway: a refusal is often the screen being out of date —
          // a chore somebody archived, a task already done — and leaving the
          // stale tile there invites the same tap again.
          refresh();
        }
      })();

      return true;
    },
    [begin, complete, fail, logMutation, refresh],
  );

  const logToken = useCallback(
    (token: string, source: LogAttemptSource): boolean => {
      const key = tokenAttemptKey(token);
      const accepted = begin({
        key,
        choreId: null,
        token,
        choreName: null,
        points: null,
        taskId: null,
        source,
      });
      if (!accepted) return false;

      void (async () => {
        try {
          const result = await logByQrMutation.mutateAsync({ token, source });
          const name = cachedChoreName(result.log.householdId, result.log.choreId);
          complete(key, outcomeOf(result, name, Date.now()));
          refresh();
        } catch (error) {
          fail(key, reasonOf(error));
          refresh();
        }
      })();

      return true;
    },
    [begin, cachedChoreName, complete, fail, logByQrMutation, refresh],
  );

  const logChoreById = useCallback(
    (choreId: string, source: LogAttemptSource): boolean => {
      const key = choreAttemptKey(choreId);
      const accepted = begin({
        key,
        choreId,
        token: null,
        choreName: null,
        points: null,
        // Unknown from here, so Today hides nothing optimistically. The refresh
        // below is what takes the task off the list, a round trip later.
        taskId: null,
        source,
      });
      if (!accepted) return false;

      void (async () => {
        try {
          const result = await logMutation.mutateAsync({ choreId, source });
          const name = cachedChoreName(result.log.householdId, result.log.choreId);
          complete(key, outcomeOf(result, name, Date.now()));
          refresh();
        } catch (error) {
          fail(key, reasonOf(error));
          refresh();
        }
      })();

      return true;
    },
    [begin, cachedChoreName, complete, fail, logMutation, refresh],
  );

  /**
   * Held from the tap until the answer, so a second tap on Undo sends nothing.
   *
   * A ref rather than the store's `undoing` flag: that flag is read through a
   * render, and two taps a frame apart both run against the value React last
   * committed. The second call would be answered `already_undone` and flash
   * "Still logged" over a sheet that did exactly what it was asked.
   */
  const undoInFlight = useRef(false);

  const undo = useCallback((): void => {
    if (undoInFlight.current) return;
    const attempt = useLogAttemptStore.getState().attempt;
    if (attempt === null || attempt.status !== 'done') return;
    const { key } = attempt.target;
    const { logId } = attempt.outcome;
    undoInFlight.current = true;
    startUndo();

    void (async () => {
      try {
        const result = await undoMutation.mutateAsync({ logId });
        undone(key, result.balance);
        refresh();
      } catch (error) {
        // Every refusal has a stable reason — the window closed, somebody
        // already undid it, the points are spent (spec §3.1) — and each of them
        // is a different sentence on the sheet.
        refuseUndo(reasonOf(error));
      } finally {
        undoInFlight.current = false;
      }
    })();
  }, [refresh, refuseUndo, startUndo, undoMutation, undone]);

  return { logChore, logToken, logChoreById, undo };
}
