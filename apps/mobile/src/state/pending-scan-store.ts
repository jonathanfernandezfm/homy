import { create } from 'zustand';
import {
  forgetScan,
  noPendingScan,
  type PendingScan,
  rememberScan,
  type ScannedSticker,
  takeScan,
} from '../features/logging/pending-scan';

/**
 * The sticker token somebody opened before signing in, waiting to be resumed
 * (`features/logging/pending-scan.ts`).
 *
 * Session-local and **not** persisted. A token that survived a relaunch would
 * outlive the moment it belonged to — somebody scanning a jar, being asked to
 * sign in, and giving up — and would then log a chore the next time the app
 * opened, for whoever opened it.
 */

interface PendingScanState {
  readonly pending: PendingScan | null;
  remember: (scan: ScannedSticker) => void;
  /**
   * Hands it over once and forgets it. `null` when there is nothing waiting, or
   * when what was waiting has been waiting too long (`PENDING_SCAN_TTL_MS`).
   */
  take: () => PendingScan | null;
  forget: () => void;
}

export const usePendingScanStore = create<PendingScanState>()((set, get) => ({
  pending: noPendingScan.pending,

  remember: (scan) => {
    set((state) => rememberScan({ pending: state.pending }, scan, Date.now()));
  },

  take: () => {
    const { state, taken } = takeScan({ pending: get().pending }, Date.now());
    // Set even when nothing was taken: an expired token has to go, or the
    // resume effect would ask again on every render.
    if (get().pending !== state.pending) set(state);
    return taken;
  },

  forget: () => {
    set((state) => forgetScan({ pending: state.pending }));
  },
}));
