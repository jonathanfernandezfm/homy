import { describe, expect, it } from 'vitest';
import { createFakeClock, systemClock } from '../../src/platform/clock.js';
import { createFakeIds, uuidV7Ids } from '../../src/platform/ids.js';
import { createRateLimiter } from '../../src/platform/rate-limit.js';

describe('clock', () => {
  it('reports the wall clock in production', () => {
    const before = Date.now();
    expect(systemClock.now().getTime()).toBeGreaterThanOrEqual(before);
  });

  it('only moves when a test tells it to', () => {
    const clock = createFakeClock('2026-09-19T08:00:00.000Z');

    expect(clock.now().toISOString()).toBe('2026-09-19T08:00:00.000Z');

    clock.advance(90 * 60 * 1000);
    expect(clock.now().toISOString()).toBe('2026-09-19T09:30:00.000Z');

    clock.set('2026-10-01T00:00:00.000Z');
    expect(clock.now().toISOString()).toBe('2026-10-01T00:00:00.000Z');
  });

  it('hands out copies so a caller cannot mutate the clock', () => {
    const clock = createFakeClock('2026-09-19T08:00:00.000Z');
    clock.now().setFullYear(1999);

    expect(clock.now().toISOString()).toBe('2026-09-19T08:00:00.000Z');
  });
});

describe('ids', () => {
  it('generates unique, time-ordered UUIDv7 values', () => {
    const first = uuidV7Ids.next();
    const second = uuidV7Ids.next();

    expect(first).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(first).not.toBe(second);
    expect(first < second).toBe(true);
  });

  it('generates readable, ordered ids in tests', () => {
    const ids = createFakeIds('member');

    expect(ids.next()).toBe('member-0001');
    expect(ids.next()).toBe('member-0002');
  });
});

describe('rate limiter', () => {
  it('allows up to the limit inside one window', () => {
    const clock = createFakeClock('2026-09-19T08:00:00.000Z');
    const limiter = createRateLimiter({ limit: 2, windowMs: 60_000, clock });

    expect(limiter.check('a')).toEqual({ allowed: true, retryAfterMs: 0 });
    limiter.record('a');
    expect(limiter.check('a')).toEqual({ allowed: true, retryAfterMs: 0 });
    limiter.record('a');
    expect(limiter.check('a')).toEqual({ allowed: false, retryAfterMs: 60_000 });
  });

  it('never counts a call that was not recorded', () => {
    const clock = createFakeClock('2026-09-19T08:00:00.000Z');
    const limiter = createRateLimiter({ limit: 1, windowMs: 60_000, clock });

    for (let call = 0; call < 5; call += 1) {
      expect(limiter.check('a').allowed).toBe(true);
    }
  });

  it('counts each key separately', () => {
    const clock = createFakeClock('2026-09-19T08:00:00.000Z');
    const limiter = createRateLimiter({ limit: 1, windowMs: 60_000, clock });

    limiter.record('a');
    expect(limiter.check('a').allowed).toBe(false);
    expect(limiter.check('b').allowed).toBe(true);
  });

  it('forgets a key once its window has passed', () => {
    const clock = createFakeClock('2026-09-19T08:00:00.000Z');
    const limiter = createRateLimiter({ limit: 1, windowMs: 60_000, clock });

    limiter.record('a');
    clock.advance(59_000);
    expect(limiter.check('a')).toEqual({ allowed: false, retryAfterMs: 1_000 });
    clock.advance(1_000);
    expect(limiter.check('a').allowed).toBe(true);
  });

  it('starts a fresh window on the first strike after one expired', () => {
    const clock = createFakeClock('2026-09-19T08:00:00.000Z');
    const limiter = createRateLimiter({ limit: 1, windowMs: 60_000, clock });

    limiter.record('a');
    clock.advance(60_000);
    limiter.record('a');

    expect(limiter.check('a')).toEqual({ allowed: false, retryAfterMs: 60_000 });
  });
});
