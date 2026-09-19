import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  QUIET_WAIT_MS,
  UNREACHABLE_AFTER_MS,
  type WaitStage,
} from '../src/features/session/gate-state';
import { scheduleWaitStages, waitKey } from '../src/features/session/wait-clock';

/**
 * The gate's two timers, and the thing that decides when they start over.
 *
 * The bug this covers: the timers were keyed on "is something still resolving",
 * and better-auth keeps `isPending` true across a refetch — so pressing Retry
 * never restarted them, both were already spent, and the gate sat on blank
 * paper until the request settled on its own.
 */

describe('waitKey', () => {
  it('is stable while nothing about the wait has changed', () => {
    expect(waitKey({ resolving: true, attempt: 0 })).toBe(waitKey({ resolving: true, attempt: 0 }));
  });

  it('changes when a retry starts a new attempt, even mid-wait', () => {
    // `resolving` deliberately stays true: that is exactly the state a retry is
    // pressed in, and the timers still have to be re-armed.
    expect(waitKey({ resolving: true, attempt: 1 })).not.toBe(
      waitKey({ resolving: true, attempt: 0 }),
    );
  });

  it('is null when nothing is being waited for', () => {
    expect(waitKey({ resolving: false, attempt: 0 })).toBeNull();
    expect(waitKey({ resolving: true, attempt: 0 })).not.toBeNull();
  });
});

describe('scheduleWaitStages', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('moves from quiet to long to expired at the documented times', () => {
    const stages: WaitStage[] = [];
    scheduleWaitStages((stage) => stages.push(stage));

    vi.advanceTimersByTime(QUIET_WAIT_MS - 1);
    expect(stages).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(stages).toEqual(['long']);
    vi.advanceTimersByTime(UNREACHABLE_AFTER_MS - QUIET_WAIT_MS);
    expect(stages).toEqual(['long', 'expired']);
  });

  it('stops when the wait is cancelled', () => {
    const stages: WaitStage[] = [];
    const cancel = scheduleWaitStages((stage) => stages.push(stage));
    cancel();
    vi.advanceTimersByTime(UNREACHABLE_AFTER_MS * 2);
    expect(stages).toEqual([]);
  });

  it('runs the whole ladder again for a second attempt', () => {
    const stages: WaitStage[] = [];
    const cancel = scheduleWaitStages((stage) => stages.push(stage));
    vi.advanceTimersByTime(UNREACHABLE_AFTER_MS);
    expect(stages).toEqual(['long', 'expired']);

    // What a retry does: cancel the spent timers and arm a fresh pair.
    cancel();
    scheduleWaitStages((stage) => stages.push(stage));
    vi.advanceTimersByTime(QUIET_WAIT_MS);
    expect(stages).toEqual(['long', 'expired', 'long']);
    vi.advanceTimersByTime(UNREACHABLE_AFTER_MS);
    expect(stages).toEqual(['long', 'expired', 'long', 'expired']);
  });
});
