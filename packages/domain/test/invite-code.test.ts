import { describe, expect, it } from 'vitest';
import {
  formatInviteCode,
  generateInviteCode,
  INVITE_CODE_ALPHABET,
  INVITE_CODE_LENGTH,
  normalizeInviteCode,
} from '../src/index.js';

/** A random source that walks the alphabet, so codes are readable in assertions. */
function drawing(indexes: readonly number[]): () => number {
  let draw = 0;
  return () => indexes[draw++] ?? 0;
}

describe('INVITE_CODE_ALPHABET', () => {
  it('is the spec alphabet, free of look-alike characters', () => {
    expect(INVITE_CODE_ALPHABET).toBe('ABCDEFGHJKMNPQRSTUVWXYZ23456789');
    expect(INVITE_CODE_LENGTH).toBe(8);
    for (const confusing of ['I', 'L', 'O', '0', '1']) {
      expect(INVITE_CODE_ALPHABET).not.toContain(confusing);
    }
  });
});

describe('generateInviteCode', () => {
  it('maps the low end of the index range to the first letter', () => {
    expect(generateInviteCode(() => 0)).toBe('AAAAAAAA');
  });

  it('maps the high end of the index range to the last character', () => {
    expect(generateInviteCode(() => INVITE_CODE_ALPHABET.length - 1)).toBe('99999999');
  });

  it('draws one uniform index per character, always over the whole alphabet', () => {
    const bounds: number[] = [];
    const code = generateInviteCode((exclusiveMax) => {
      bounds.push(exclusiveMax);
      return bounds.length - 1;
    });

    expect(code).toBe('ABCDEFGH');
    expect(bounds).toEqual(Array.from({ length: 8 }, () => INVITE_CODE_ALPHABET.length));
  });

  it('always produces a code it can read back', () => {
    for (let attempt = 0; attempt < 200; attempt += 1) {
      const code = generateInviteCode((max) => Math.floor(Math.random() * max));
      expect(code).toHaveLength(8);
      expect(normalizeInviteCode(code)).toBe(code);
    }
  });

  it('clamps a random source that strays outside the alphabet', () => {
    expect(generateInviteCode(() => INVITE_CODE_ALPHABET.length)).toBe('99999999');
    expect(generateInviteCode(() => -1)).toBe('AAAAAAAA');
  });

  it('draws from a source that can produce every character', () => {
    const seen = new Set<string>();
    for (let index = 0; index < INVITE_CODE_ALPHABET.length; index += 1) {
      seen.add(generateInviteCode(drawing([index])).charAt(0));
    }

    expect(seen.size).toBe(INVITE_CODE_ALPHABET.length);
  });
});

describe('normalizeInviteCode', () => {
  it('accepts a clean code', () => {
    expect(normalizeInviteCode('ABC23456')).toBe('ABC23456');
  });

  it('is case-insensitive and forgives decoration', () => {
    expect(normalizeInviteCode('abc23456')).toBe('ABC23456');
    expect(normalizeInviteCode('  abc-23456 ')).toBe('ABC23456');
    expect(normalizeInviteCode('ab c-2 3 456')).toBe('ABC23456');
    expect(normalizeInviteCode('ABC2–3456')).toBe('ABC23456');
    expect(normalizeInviteCode('ABCD-EFGH')).toBe('ABCDEFGH');
  });

  it.each(['', 'ABC234', 'ABC2345', 'ABC234567', 'ABC2345O', 'ABC23451', 'ABC2345!', 'ABCÑ3456'])(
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

describe('formatInviteCode', () => {
  it('groups a code into two readable halves', () => {
    expect(formatInviteCode('ABC23456')).toBe('ABC2-3456');
  });

  it('formats a code a human typed loosely', () => {
    expect(formatInviteCode(' abc-23456 ')).toBe('ABC2-3456');
  });

  it('hands back anything that is not a code untouched', () => {
    expect(formatInviteCode('nope')).toBe('nope');
  });
});
