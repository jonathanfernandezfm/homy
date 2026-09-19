import { describe, expect, it } from 'vitest';
import {
  generateInviteCode,
  INVITE_CODE_ALPHABET,
  INVITE_CODE_LENGTH,
  normalizeInviteCode,
} from '../src/index.js';

describe('INVITE_CODE_ALPHABET', () => {
  it('is the spec alphabet, free of look-alike characters', () => {
    expect(INVITE_CODE_ALPHABET).toBe('ABCDEFGHJKMNPQRSTUVWXYZ23456789');
    expect(INVITE_CODE_LENGTH).toBe(6);
    for (const confusing of ['I', 'L', 'O', '0', '1']) {
      expect(INVITE_CODE_ALPHABET).not.toContain(confusing);
    }
  });
});

describe('generateInviteCode', () => {
  it('maps the low end of the random range to the first letter', () => {
    expect(generateInviteCode(() => 0)).toBe('AAAAAA');
  });

  it('maps the high end of the random range to the last character', () => {
    expect(generateInviteCode(() => 0.999_999)).toBe('999999');
  });

  it('consumes one random draw per character', () => {
    const draws = [0.5, 1.5, 2.5, 3.5, 4.5, 5.5].map((bucket) => bucket / 31);
    let index = 0;
    expect(generateInviteCode(() => draws[index++] ?? 0)).toBe('ABCDEF');
    expect(index).toBe(6);
  });

  it('always produces a code it can read back', () => {
    for (let attempt = 0; attempt < 200; attempt += 1) {
      const code = generateInviteCode(Math.random);
      expect(code).toHaveLength(6);
      expect(normalizeInviteCode(code)).toBe(code);
    }
  });

  it('tolerates a random source that returns the exclusive bound', () => {
    expect(generateInviteCode(() => 1)).toBe('999999');
  });
});

describe('normalizeInviteCode', () => {
  it('accepts a clean code', () => {
    expect(normalizeInviteCode('ABC234')).toBe('ABC234');
  });

  it('is case-insensitive and forgives decoration', () => {
    expect(normalizeInviteCode('abc234')).toBe('ABC234');
    expect(normalizeInviteCode('  abc-234 ')).toBe('ABC234');
    expect(normalizeInviteCode('ab c-2 3 4')).toBe('ABC234');
    expect(normalizeInviteCode('ABC–234')).toBe('ABC234');
  });

  it.each(['', 'ABC23', 'ABC2345', 'ABC23O', 'ABC231', 'ABC23!', 'ABCÑ34'])(
    'rejects %o',
    (input) => {
      expect(normalizeInviteCode(input)).toBeNull();
    },
  );

  it('rejects non-strings', () => {
    expect(normalizeInviteCode(null)).toBeNull();
    expect(normalizeInviteCode(123_456)).toBeNull();
  });
});
