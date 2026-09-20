import { create } from 'zustand';
import {
  beginAttempt,
  completeAttempt,
  failAttempt,
  type LogAttempt,
  type LogOutcome,
  type LogTarget,
  releaseAttempt,
  undoAttempt,
} from '../features/logging/log-attempt';

/**
 * The one log in flight, shared by the screen that started it and the sheet that
 * reports it.
 *
 * It is a store rather than component state because the tap and the sheet live
 * on different routes: Home starts the log and then pushes `/log-success`, and a
 * scanned sticker starts it on `q/[token]`. Passing a whole result through
 * navigation parameters would mean serialising it into a URL, which is both ugly
 * and a place for a chore name to get mangled.
 *
 * Every rule about *which* transitions are legal lives in `log-attempt.ts`; this
 * is the box those values sit in. Deliberately not persisted: a success moment
 * that survives a relaunch is a congratulation for something the person no
 * longer remembers doing.
 */

interface LogAttemptState {
  readonly attempt: LogAttempt | null;
  /** Why the API refused to take the log back, if it did (spec §3.1). */
  readonly undoRefusal: string | null;
  /** True while the undo call is out. */
  readonly undoing: boolean;
  /** `false` when the tap was swallowed because something is already in flight. */
  begin: (target: LogTarget) => boolean;
  complete: (key: string, outcome: LogOutcome) => void;
  fail: (key: string, reason: string | null) => void;
  undone: (key: string, balance: number) => void;
  refuseUndo: (reason: string | null) => void;
  startUndo: () => void;
  /** Ends the moment: the sheet was dismissed. */
  clear: () => void;
  /**
   * Ends the moment only if the slot still holds the attempt the caller showed
   * (`releaseAttempt`). A screen that unmounts late must not wipe the next tap.
   */
  release: (id: string | null) => void;
}

export const useLogAttemptStore = create<LogAttemptState>()((set, get) => ({
  attempt: null,
  undoRefusal: null,
  undoing: false,

  begin: (target) => {
    const { attempt, accepted } = beginAttempt(get().attempt, target, Date.now());
    if (!accepted) return false;
    set({ attempt, undoRefusal: null, undoing: false });
    return true;
  },

  complete: (key, outcome) => {
    set((state) => ({ attempt: completeAttempt(state.attempt, key, outcome) }));
  },

  fail: (key, reason) => {
    set((state) => ({ attempt: failAttempt(state.attempt, key, reason) }));
  },

  undone: (key, balance) => {
    set((state) => ({
      attempt: undoAttempt(state.attempt, key, balance),
      undoing: false,
      undoRefusal: null,
    }));
  },

  refuseUndo: (reason) => {
    set({ undoRefusal: reason, undoing: false });
  },

  startUndo: () => {
    set({ undoing: true, undoRefusal: null });
  },

  clear: () => {
    set({ attempt: null, undoRefusal: null, undoing: false });
  },

  release: (id) => {
    set((state) => {
      const next = releaseAttempt(state.attempt, id);
      if (next === state.attempt) return state;
      return { attempt: next, undoRefusal: null, undoing: false };
    });
  },
}));

/** The attempt, for the screens that only read it. */
export function useLogAttempt(): LogAttempt | null {
  return useLogAttemptStore((state) => state.attempt);
}
