import { describe, expect, it } from 'vitest';
import {
  ATTEMPTED_TOKEN_MEMORY,
  createAttemptedTokens,
} from '../src/features/logging/attempted-tokens';

const KITCHEN = 'a1B2c3D4e5F6g7H8';
const BATHROOM = 'z9Y8x7W6v5U4t3S2';

describe('createAttemptedTokens', () => {
  it('remembers a token the app has already sent to the API', () => {
    const attempted = createAttemptedTokens();
    expect(attempted.has(KITCHEN)).toBe(false);
    attempted.record(KITCHEN);
    expect(attempted.has(KITCHEN)).toBe(true);
    expect(attempted.has(BATHROOM)).toBe(false);
  });

  it('ignores an attempt that carried no token', () => {
    const attempted = createAttemptedTokens();
    attempted.record(null);
    expect(attempted.has('')).toBe(false);
  });

  it('is unbothered by the same token twice', () => {
    const attempted = createAttemptedTokens();
    attempted.record(KITCHEN);
    attempted.record(KITCHEN);
    expect(attempted.has(KITCHEN)).toBe(true);
  });

  it('forgets the oldest once it is full, rather than growing forever', () => {
    const attempted = createAttemptedTokens(2);
    attempted.record('one');
    attempted.record('two');
    attempted.record('three');
    expect(attempted.has('one')).toBe(false);
    expect(attempted.has('two')).toBe(true);
    expect(attempted.has('three')).toBe(true);
  });

  it('keeps enough for a walk around the house', () => {
    expect(ATTEMPTED_TOKEN_MEMORY).toBeGreaterThanOrEqual(16);
  });
});
