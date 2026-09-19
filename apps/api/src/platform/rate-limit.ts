import type { Clock } from './clock.js';

export interface RateLimitVerdict {
  readonly allowed: boolean;
  /** How long the caller must wait; `0` when the call was allowed. */
  readonly retryAfterMs: number;
}

export interface RateLimiter {
  consume(key: string): RateLimitVerdict;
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
 * single-node MVP; a shared store is the obvious upgrade when the API scales out.
 */
export function createRateLimiter({ limit, windowMs, clock }: RateLimiterOptions): RateLimiter {
  const windows = new Map<string, Window>();

  return {
    consume(key) {
      const now = clock.now().getTime();
      const window = windows.get(key);

      if (window === undefined || now - window.startedAt >= windowMs) {
        windows.set(key, { count: 1, startedAt: now });
        return { allowed: true, retryAfterMs: 0 };
      }

      if (window.count >= limit) {
        return { allowed: false, retryAfterMs: window.startedAt + windowMs - now };
      }

      window.count += 1;
      return { allowed: true, retryAfterMs: 0 };
    },
  };
}
