import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useCallback, useRef, useState } from 'react';
import { reasonOf, useTRPC } from '../../lib/trpc';

/**
 * Spending points to hand a turn on.
 *
 * A pass is the most expensive thing a tap in this app can do: it moves points,
 * reassigns a task, and gives the receiver two turns in a row (spec §3.1). So
 * unlike a log it is **not** optimistic — nothing on the screen changes until
 * the server has agreed — and it is latched from the tap to the answer, so the
 * second of two quick taps on "Yes, pass it on" sends nothing.
 *
 * The latch is a ref rather than the `pending` flag below, for the reason
 * `use-logger.ts` gives about Undo: a flag is read through a render, and two
 * taps a frame apart both see the value React last committed. A ref is read at
 * the moment of the tap.
 */

export type PassAnswer =
  | {
      readonly status: 'passed';
      readonly cost: number;
      /** The passer's balance afterwards, straight from the server. */
      readonly balance: number;
      readonly receiverId: string;
    }
  /** Every rejection the domain defines (`PassRejection`), plus anything else. */
  | { readonly status: 'refused'; readonly reason: string | null }
  /** The tap was swallowed: one is already in flight. */
  | { readonly status: 'ignored' };

export interface Passer {
  readonly pass: (taskId: string) => Promise<PassAnswer>;
  readonly pending: boolean;
}

export function usePass(): Passer {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const mutation = useMutation(trpc.tasks.pass.mutationOptions());
  const inFlight = useRef(false);
  const [pending, setPending] = useState(false);

  /**
   * Everything a pass can have changed — Stats too, since the passer keeps a
   * credit for it there. By path rather than by household id: a task id names
   * its own household, which need not be the one on screen.
   */
  const refresh = useCallback(async (): Promise<void> => {
    await Promise.all([
      queryClient.invalidateQueries(trpc.tasks.list.pathFilter()),
      queryClient.invalidateQueries(trpc.points.balances.pathFilter()),
      queryClient.invalidateQueries(trpc.activity.feed.pathFilter()),
      queryClient.invalidateQueries(trpc.chores.list.pathFilter()),
      queryClient.invalidateQueries(trpc.stats.summary.pathFilter()),
    ]);
  }, [
    queryClient,
    trpc.activity.feed,
    trpc.chores.list,
    trpc.points.balances,
    trpc.stats.summary,
    trpc.tasks.list,
  ]);

  const pass = useCallback(
    async (taskId: string): Promise<PassAnswer> => {
      if (inFlight.current) return { status: 'ignored' };
      inFlight.current = true;
      setPending(true);
      try {
        const result = await mutation.mutateAsync({ taskId });
        await refresh();
        return {
          status: 'passed',
          cost: result.cost,
          balance: result.balance,
          receiverId: result.receiverId,
        };
      } catch (error) {
        // A refusal is often the screen being out of date — somebody logged the
        // chore, somebody left the rotation — so the lists are re-read either
        // way, and the reason is shown as its own sentence.
        await refresh();
        return { status: 'refused', reason: reasonOf(error) };
      } finally {
        inFlight.current = false;
        setPending(false);
      }
    },
    [mutation, refresh],
  );

  return { pass, pending };
}
