import { describe, expect, it } from 'vitest';
import {
  API_UNDO_WINDOW_MS,
  isWithinApiUndoWindow,
  SHEET_UNDO_WINDOW_MS,
  startUndoClock,
  UNDO_TICK_MS,
  undoOffer,
  undoSecondsLeft,
} from '../src/features/logging/undo-window';

const LOGGED_AT = 1_000_000;

describe('undoSecondsLeft', () => {
  it('counts the sheet window down to zero', () => {
    expect(undoSecondsLeft(LOGGED_AT, LOGGED_AT)).toBe(8);
    expect(undoSecondsLeft(LOGGED_AT, LOGGED_AT + 1)).toBe(8);
    expect(undoSecondsLeft(LOGGED_AT, LOGGED_AT + 1_000)).toBe(7);
    expect(undoSecondsLeft(LOGGED_AT, LOGGED_AT + 7_001)).toBe(1);
    expect(undoSecondsLeft(LOGGED_AT, LOGGED_AT + 8_000)).toBe(0);
  });

  it('rounds up, so the last second is shown as one rather than zero', () => {
    expect(undoSecondsLeft(LOGGED_AT, LOGGED_AT + 7_999)).toBe(1);
  });

  it('never goes negative, however long the app was asleep', () => {
    expect(undoSecondsLeft(LOGGED_AT, LOGGED_AT + 60 * 60 * 1_000)).toBe(0);
  });

  it('never exceeds the window when the clock has moved backwards', () => {
    expect(undoSecondsLeft(LOGGED_AT, LOGGED_AT - 5_000)).toBe(8);
  });

  it('survives a time that is not a time', () => {
    expect(undoSecondsLeft(LOGGED_AT, Number.NaN)).toBe(8);
  });

  it('counts a window it is given rather than only its own', () => {
    expect(undoSecondsLeft(LOGGED_AT, LOGGED_AT, 3_000)).toBe(3);
    expect(undoSecondsLeft(LOGGED_AT, LOGGED_AT + 2_000, 3_000)).toBe(1);
  });
});

describe('isWithinApiUndoWindow', () => {
  it('lasts a day, unlike the sheet', () => {
    expect(SHEET_UNDO_WINDOW_MS).toBeLessThan(API_UNDO_WINDOW_MS);
    expect(isWithinApiUndoWindow(LOGGED_AT, LOGGED_AT + SHEET_UNDO_WINDOW_MS + 1)).toBe(true);
    expect(isWithinApiUndoWindow(LOGGED_AT, LOGGED_AT + API_UNDO_WINDOW_MS)).toBe(true);
    expect(isWithinApiUndoWindow(LOGGED_AT, LOGGED_AT + API_UNDO_WINDOW_MS + 1)).toBe(false);
  });

  it('does not call a clock disagreement an expiry', () => {
    expect(isWithinApiUndoWindow(LOGGED_AT, LOGGED_AT - 10_000)).toBe(true);
  });
});

describe('undoOffer', () => {
  it('offers the undo for the length of the sheet window', () => {
    expect(undoOffer({ status: 'done', answeredAt: LOGGED_AT, now: LOGGED_AT })).toBe('offered');
    expect(undoOffer({ status: 'done', answeredAt: LOGGED_AT, now: LOGGED_AT + 7_900 })).toBe(
      'offered',
    );
    expect(undoOffer({ status: 'done', answeredAt: LOGGED_AT, now: LOGGED_AT + 8_000 })).toBe(
      'expired',
    );
  });

  it('never offers an undo for a log that was never written', () => {
    expect(undoOffer({ status: 'pending', answeredAt: LOGGED_AT, now: LOGGED_AT })).toBe('expired');
    expect(undoOffer({ status: 'failed', answeredAt: LOGGED_AT, now: LOGGED_AT })).toBe('expired');
  });

  it('reports a log that is already back', () => {
    expect(undoOffer({ status: 'undone', answeredAt: LOGGED_AT, now: LOGGED_AT })).toBe('undone');
  });

  it('stops offering once the API has refused, and says so instead', () => {
    expect(
      undoOffer({
        status: 'done',
        answeredAt: LOGGED_AT,
        now: LOGGED_AT,
        refusal: 'undo_would_overdraw',
      }),
    ).toBe('refused');
  });

  it('treats no refusal and an absent refusal the same', () => {
    expect(
      undoOffer({ status: 'done', answeredAt: LOGGED_AT, now: LOGGED_AT, refusal: null }),
    ).toBe('offered');
  });

  it('expires the offer for a log that is older than the API window', () => {
    expect(
      undoOffer({ status: 'done', answeredAt: LOGGED_AT, now: LOGGED_AT + API_UNDO_WINDOW_MS + 1 }),
    ).toBe('expired');
  });
});

describe('startUndoClock', () => {
  it('publishes the clock and stops itself when the offer is spent', async () => {
    const ticks: number[] = [];
    let now = LOGGED_AT;
    const stop = startUndoClock(
      LOGGED_AT,
      (sample) => ticks.push(sample),
      () => {
        // Each tick is a whole second of pretend time, so eight of them spend the
        // window — but the interval is real, and must stop by itself.
        now += 1_000;
        return now;
      },
    );

    await new Promise((resolve) => setTimeout(resolve, UNDO_TICK_MS * 12));
    stop();

    expect(ticks.length).toBe(8);
    expect(undoSecondsLeft(LOGGED_AT, ticks[ticks.length - 1] ?? 0)).toBe(0);
  });

  it('can be stopped before it expires', async () => {
    const ticks: number[] = [];
    const stop = startUndoClock(
      LOGGED_AT,
      (sample) => ticks.push(sample),
      () => LOGGED_AT,
    );
    stop();
    await new Promise((resolve) => setTimeout(resolve, UNDO_TICK_MS * 3));
    expect(ticks).toHaveLength(0);
  });
});
