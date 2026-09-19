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
    expect(buildQrPayload('https://homy.example.com', token)).toBe(
      `https://homy.example.com/q/${token}`,
    );
  });

  it('tolerates a trailing slash or a base path in the public URL', () => {
    expect(buildQrPayload('https://homy.example.com/', token)).toBe(
      `https://homy.example.com/q/${token}`,
    );
    expect(buildQrPayload('https://example.com/homy//', token)).toBe(
      `https://example.com/homy/q/${token}`,
    );
  });

  it('refuses to print a payload for an unusable token', () => {
    expect(() => buildQrPayload('https://homy.example.com', 'short')).toThrow(RangeError);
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
    expect(parseQrPayload(buildQrPayload('https://homy.example.com', token))).toBe(token);
  });

  it.each([
    `https://homy.example.com/q/${token}`,
    `http://192.168.1.10:3000/q/${token}`,
    `https://example.com/homy/q/${token}`,
    `https://homy.example.com/q/${token}/`,
    `https://homy.example.com/q/${token}?source=widget`,
    `https://homy.example.com/q/${token}#ref`,
    `homy://q/${token}`,
    `homy://q/${token}?source=widget`,
    token,
    `  ${token}  `,
  ])('reads the token out of %o', (text) => {
    expect(parseQrPayload(text)).toBe(token);
  });

  it.each([
    '',
    '   ',
    'not a payload',
    'https://homy.example.com/q/short',
    `https://homy.example.com/x/${token}`,
    `https://homy.example.com/q/${token}extra-but-way-too-long-${'z'.repeat(60)}`,
    `homy://x/${token}`,
    `homy://q/${'a'.repeat(15)}`,
    `${token}+`,
  ])('returns null for %o', (text) => {
    expect(parseQrPayload(text)).toBeNull();
  });

  it('returns null for non-strings', () => {
    expect(parseQrPayload(null)).toBeNull();
    expect(parseQrPayload(undefined)).toBeNull();
  });
});
