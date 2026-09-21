/**
 * How long Undo is offered, and how the countdown on the success sheet is
 * computed.
 *
 * Two windows, and they are not the same length. The API lets the logger take a
 * log back for a whole day (`canUndo` in `@hofy/domain`); the success sheet
 * offers it for eight seconds (spec §6), because the sheet is a *moment* — it is
 * dismissed, the house moves on, and an Undo button that lingers on a screen
 * nobody is looking at is not a safety net. The rest of the day is reached
 * through the activity feed, where the entry is, and where the same refusals
 * apply.
 *
 * Everything here is arithmetic on two timestamps: no state, no timers held, so
 * a clock that jumps or a screen that was asleep for an hour cannot leave a
 * countdown stuck at 3.
 */

/**
 * The sheet's offer. Mirrors `durations.undoWindow` in `design/motion.ts`, which
 * cannot be imported here: that module pulls in Reanimated, and this one is unit
 * tested in plain Node.
 */
export const SHEET_UNDO_WINDOW_MS = 8_000;

/** The same window in whole seconds, for the copy that names it once. */
export const SHEET_UNDO_SECONDS = SHEET_UNDO_WINDOW_MS / 1_000;

/** Mirrors `UNDO_WINDOW_MS` in `@hofy/domain`'s `logging.ts`, which is private. */
export const API_UNDO_WINDOW_MS = 24 * 60 * 60 * 1_000;

/** Ticks that keep the countdown honest without re-rendering on every frame. */
export const UNDO_TICK_MS = 250;

/**
 * Whole seconds still on the offer, rounded up so "1" is shown for the last
 * second rather than a 0 that is still pressable.
 *
 * Clamped at both ends: a clock that moved backwards (a device syncing time, a
 * web preview reloaded) must not report more than the window, and one that
 * jumped forwards must not report a negative countdown.
 */
export function undoSecondsLeft(
  answeredAt: number,
  now: number,
  windowMs: number = SHEET_UNDO_WINDOW_MS,
): number {
  const total = Math.ceil(windowMs / 1_000);
  const elapsed = now - answeredAt;
  if (!Number.isFinite(elapsed) || elapsed < 0) return total;
  const left = Math.ceil((windowMs - elapsed) / 1_000);
  return Math.min(total, Math.max(0, left));
}

/** Whether the API would still accept the undo at all (its own window, §3.1). */
export function isWithinApiUndoWindow(answeredAt: number, now: number): boolean {
  const elapsed = now - answeredAt;
  if (!Number.isFinite(elapsed)) return false;
  // A log that claims to be from the future is not expired; it is a clock
  // disagreement, and refusing the undo would strand the person who just tapped.
  return elapsed <= API_UNDO_WINDOW_MS;
}

/** What the sheet should draw where the Undo button goes. */
export type UndoOffer = 'offered' | 'expired' | 'undone' | 'refused';

export interface UndoOfferInput {
  /** The attempt's status, so a failed log never offers an undo. */
  readonly status: 'pending' | 'done' | 'failed' | 'undone';
  /** When the answer arrived on this device, in epoch ms (`log-attempt.ts`). */
  readonly answeredAt: number;
  readonly now: number;
  /** Set once the API has refused an undo, which ends the offer. */
  readonly refusal?: string | null;
}

export function undoOffer(input: UndoOfferInput): UndoOffer {
  if (input.status === 'undone') return 'undone';
  if (input.status !== 'done') return 'expired';
  if (input.refusal !== null && input.refusal !== undefined) return 'refused';
  if (!isWithinApiUndoWindow(input.answeredAt, input.now)) return 'expired';
  return undoSecondsLeft(input.answeredAt, input.now) > 0 ? 'offered' : 'expired';
}

/**
 * Publishes a fresh reading of the clock on a fixed tick until the offer is
 * spent, then stops.
 *
 * It hands over the *time*, not a countdown, so everything the sheet draws — the
 * number, whether the button is there at all — is derived from one sample and
 * cannot disagree with itself. And because every tick re-reads the real clock
 * instead of decrementing a variable, an app that was asleep for a minute comes
 * back with the offer correctly spent rather than stuck at three.
 */
export function startUndoClock(
  answeredAt: number,
  onTick: (now: number) => void,
  clock: () => number = Date.now,
): () => void {
  let timer: ReturnType<typeof setInterval> | null = null;
  const stop = (): void => {
    if (timer !== null) clearInterval(timer);
    timer = null;
  };
  timer = setInterval(() => {
    const now = clock();
    onTick(now);
    if (undoSecondsLeft(answeredAt, now) === 0) stop();
  }, UNDO_TICK_MS);
  return stop;
}
