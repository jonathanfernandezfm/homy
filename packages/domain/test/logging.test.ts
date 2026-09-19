import { describe, expect, it } from 'vitest';
import {
  canUndo,
  DUPLICATE_WINDOW_MS,
  isDuplicateLog,
  pointsForCompletion,
  validateDoneAt,
} from '../src/index.js';

const now = new Date('2024-05-10T12:00:00Z');
const ago = (ms: number) => new Date(now.getTime() - ms);
const SECOND = 1_000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

describe('isDuplicateLog', () => {
  it('is not a duplicate when the member never logged this chore', () => {
    expect(isDuplicateLog(null, now)).toBe(false);
    expect(isDuplicateLog(undefined, now)).toBe(false);
  });

  it('absorbs a double tap inside the 60 second window', () => {
    expect(isDuplicateLog(ago(0), now)).toBe(true);
    expect(isDuplicateLog(ago(59 * SECOND), now)).toBe(true);
  });

  it('lets a genuine repeat through once the window closes', () => {
    expect(isDuplicateLog(ago(MINUTE), now)).toBe(false);
    expect(isDuplicateLog(ago(5 * MINUTE), now)).toBe(false);
  });

  // Backdating means "close in time" is not the same as "logged most recently",
  // so the window is published for callers that have to search for a candidate.
  it('publishes the window it measures, in both directions', () => {
    expect(DUPLICATE_WINDOW_MS).toBe(MINUTE);
    expect(isDuplicateLog(new Date(now.getTime() + 59 * SECOND), now)).toBe(true);
    expect(isDuplicateLog(new Date(now.getTime() + DUPLICATE_WINDOW_MS), now)).toBe(false);
  });
});

describe('validateDoneAt', () => {
  it('accepts now and recent backdating', () => {
    expect(validateDoneAt(now, now)).toEqual({ ok: true });
    expect(validateDoneAt(ago(3 * DAY), now)).toEqual({ ok: true });
    expect(validateDoneAt(ago(7 * DAY), now)).toEqual({ ok: true });
  });

  it('rejects backdating beyond seven days', () => {
    expect(validateDoneAt(ago(7 * DAY + 1), now)).toEqual({
      ok: false,
      reason: 'done_at_out_of_range',
    });
  });

  it('rejects the future', () => {
    expect(validateDoneAt(new Date(now.getTime() + 1), now)).toEqual({
      ok: false,
      reason: 'done_at_out_of_range',
    });
  });

  it('rejects an invalid date', () => {
    expect(validateDoneAt(new Date(Number.NaN), now)).toEqual({
      ok: false,
      reason: 'done_at_out_of_range',
    });
  });
});

describe('canUndo', () => {
  const log = { memberId: 'a', doneAt: ago(HOUR), undoneAt: null };

  it('lets the logger undo their own fresh log', () => {
    expect(canUndo({ log, memberId: 'a', now })).toEqual({ ok: true });
  });

  it('refuses somebody else', () => {
    expect(canUndo({ log, memberId: 'b', now })).toEqual({ ok: false, reason: 'not_owner' });
  });

  it('refuses a log that is already undone', () => {
    expect(canUndo({ log: { ...log, undoneAt: ago(MINUTE) }, memberId: 'a', now })).toEqual({
      ok: false,
      reason: 'already_undone',
    });
  });

  it('closes the window after 24 hours', () => {
    expect(canUndo({ log: { ...log, doneAt: ago(DAY) }, memberId: 'a', now })).toEqual({
      ok: true,
    });
    expect(canUndo({ log: { ...log, doneAt: ago(DAY + SECOND) }, memberId: 'a', now })).toEqual({
      ok: false,
      reason: 'undo_window_expired',
    });
  });

  it('measures a backdated log from when it was created', () => {
    const backdated = { memberId: 'a', doneAt: ago(5 * DAY), createdAt: ago(MINUTE) };
    expect(canUndo({ log: backdated, memberId: 'a', now })).toEqual({ ok: true });
  });
});

describe('pointsForCompletion', () => {
  it('awards the chore points for an ordinary log', () => {
    expect(pointsForCompletion({ chorePoints: 15, task: null, loggerMemberId: 'a' })).toEqual({
      points: 15,
      passBonus: 0,
    });
  });

  it('awards no bonus for a task that was never passed', () => {
    expect(
      pointsForCompletion({ chorePoints: 15, task: { passedFromId: null }, loggerMemberId: 'a' }),
    ).toEqual({ points: 15, passBonus: 0 });
  });

  it('pays the pass bonus to whoever picks the task up', () => {
    expect(
      pointsForCompletion({ chorePoints: 15, task: { passedFromId: 'b' }, loggerMemberId: 'a' }),
    ).toEqual({ points: 15, passBonus: 15 });
  });

  it('pays no bonus when the passer completes it after all', () => {
    expect(
      pointsForCompletion({ chorePoints: 15, task: { passedFromId: 'a' }, loggerMemberId: 'a' }),
    ).toEqual({ points: 15, passBonus: 0 });
  });
});
