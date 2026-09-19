import type { Clock } from './clock.js';

export interface RateLimitVerdict {
  readonly allowed: boolean;
  /** How long the caller must wait; `0` when the call is allowed. */
  readonly retryAfterMs: number;
}

/**
 * Deliberately split in two: the caller asks `check` *before* doing the work
 * and `record` only when the work failed, so a limiter can count failures
 * without charging the people who get it right.
 */
export interface RateLimiter {
  /** The verdict for `key`, counting nothing. */
  check(key: string): RateLimitVerdict;
  /** Counts one strike against `key`. */
  record(key: string): void;
}

export interface RateLimiterOptions {
  readonly limit: number;
  readonly windowMs: number;
  readonly clock: Clock;
}

interface Window {
  count: number;
  startedAt: number;
}

/**
 * Fixed-window counter held in this process only. Enough for a self-hosted
 * single-node MVP; a shared store is the obvious upgrade when the API scales
 * out, because these counters reset whenever the process restarts.
 */
export function createRateLimiter({ limit, windowMs, clock }: RateLimiterOptions): RateLimiter {
  const windows = new Map<string, Window>();

  /** The live window for `key`, or `undefined` once it has rolled over. */
  function currentWindow(key: string, now: number): Window | undefined {
    const window = windows.get(key);
    if (window === undefined || now - window.startedAt >= windowMs) return undefined;
    return window;
  }

  return {
    check(key) {
      const now = clock.now().getTime();
      const window = currentWindow(key, now);

      if (window === undefined || window.count < limit) return { allowed: true, retryAfterMs: 0 };
      return { allowed: false, retryAfterMs: window.startedAt + windowMs - now };
    },

    record(key) {
      const now = clock.now().getTime();
      const window = currentWindow(key, now);

      if (window === undefined) windows.set(key, { count: 1, startedAt: now });
      else window.count += 1;
    },
  };
}
