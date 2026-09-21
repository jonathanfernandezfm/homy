import { describe, expect, it } from 'vitest';
import { buildQrPayload, isQrToken, parseQrPayload } from '../src/index.js';

const token = 'abcDEF123456_-xyz';

describe('isQrToken', () => {
  it('accepts url-safe tokens between 16 and 64 characters', () => {
    expect(isQrToken(token)).toBe(true);
    expect(isQrToken('a'.repeat(16))).toBe(true);
    expect(isQrToken('a'.repeat(64))).toBe(true);
  });

  it.each(['a'.repeat(15), 'a'.repeat(65), `${'a'.repeat(15)}+`, `${'a'.repeat(15)}/`, ''])(
    'rejects %o',
    (value) => {
      expect(isQrToken(value)).toBe(false);
    },
  );

  it('rejects non-strings', () => {
    expect(isQrToken(null)).toBe(false);
    expect(isQrToken(12)).toBe(false);
  });
});

describe('buildQrPayload', () => {
  it('builds the printed sticker URL', () => {
    expect(buildQrPayload('https://hofy.example.com', token)).toBe(
      `https://hofy.example.com/q/${token}`,
    );
  });

  it('tolerates a trailing slash or a base path in the public URL', () => {
    expect(buildQrPayload('https://hofy.example.com/', token)).toBe(
      `https://hofy.example.com/q/${token}`,
    );
    expect(buildQrPayload('https://example.com/hofy//', token)).toBe(
      `https://example.com/hofy/q/${token}`,
    );
  });

  it('refuses to print a payload for an unusable token', () => {
    expect(() => buildQrPayload('https://hofy.example.com', 'short')).toThrow(RangeError);
  });

  it('trims a huge run of trailing slashes without quadratic backtracking', () => {
    const publicUrl = `${'/'.repeat(100000)}x`;
    const start = Date.now();
    const payload = buildQrPayload(publicUrl, token);
    const elapsed = Date.now() - start;

    expect(elapsed).toBeLessThan(200);
    expect(payload).toBe(`${publicUrl}/q/${token}`);
  });
});

describe('parseQrPayload', () => {
  it('round-trips what buildQrPayload produced', () => {
    expect(parseQrPayload(buildQrPayload('https://hofy.example.com', token))).toBe(token);
  });

  it.each([
    `https://hofy.example.com/q/${token}`,
    `http://192.168.1.10:3000/q/${token}`,
    `https://example.com/hofy/q/${token}`,
    `https://hofy.example.com/q/${token}/`,
    `https://hofy.example.com/q/${token}?source=widget`,
    `https://hofy.example.com/q/${token}#ref`,
    `hofy://q/${token}`,
    `hofy://q/${token}?source=widget`,
    token,
    `  ${token}  `,
  ])('reads the token out of %o', (text) => {
    expect(parseQrPayload(text)).toBe(token);
  });

  it.each([
    '',
    '   ',
    'not a payload',
    'https://hofy.example.com/q/short',
    `https://hofy.example.com/x/${token}`,
    `https://hofy.example.com/q/${token}extra-but-way-too-long-${'z'.repeat(60)}`,
    `hofy://x/${token}`,
    `hofy://q/${'a'.repeat(15)}`,
    `${token}+`,
  ])('returns null for %o', (text) => {
    expect(parseQrPayload(text)).toBeNull();
  });

  it('returns null for non-strings', () => {
    expect(parseQrPayload(null)).toBeNull();
    expect(parseQrPayload(undefined)).toBeNull();
  });
});
