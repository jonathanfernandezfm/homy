import { describe, expect, it } from 'vitest';
import { parseDeepLink, parseNotificationData, pathForTarget } from '../src/lib/deep-links';

/**
 * The one piece of mobile logic that is worth a test at this stage (spec §8):
 * everything else in T7 is either a token table or a component that has to be
 * looked at. Parsing a link, on the other hand, decides whether scanning a
 * sticker logs a chore or opens a 404, and it is pure.
 */

const TOKEN = 'a1B2c3D4e5F6g7H8';

describe('parseDeepLink', () => {
  it('reads the token out of the deep link form', () => {
    expect(parseDeepLink(`homy://q/${TOKEN}`)).toEqual({
      kind: 'qr',
      token: TOKEN,
      source: 'qr',
    });
  });

  it('reads the token out of a printed sticker URL on any host', () => {
    expect(parseDeepLink(`https://casa.example.org/q/${TOKEN}`)).toEqual({
      kind: 'qr',
      token: TOKEN,
      source: 'link',
    });
  });

  it('accepts a bare token, which is what a hand-typed code looks like', () => {
    expect(parseDeepLink(TOKEN)?.token).toBe(TOKEN);
  });

  it('takes the attribution from ?source= when the opener is the OS', () => {
    expect(parseDeepLink(`homy://q/${TOKEN}?source=widget`)?.source).toBe('widget');
  });

  it('ignores a source nobody issued rather than trusting the URL', () => {
    expect(parseDeepLink(`homy://q/${TOKEN}?source=app`)?.source).toBe('qr');
    expect(parseDeepLink(`homy://q/${TOKEN}?source=../../etc`)?.source).toBe('qr');
  });

  it('never lets an https link claim an attribution it cannot have', () => {
    // Anyone can put a URL in a chat message; only the OS opens `homy://`.
    expect(parseDeepLink(`https://h.example/q/${TOKEN}?source=widget`)?.source).toBe('link');
    expect(parseDeepLink(`https://h.example/q/${TOKEN}?source=qr`)?.source).toBe('link');
  });

  it('reads the scheme off the trimmed string, as the domain parser does', () => {
    expect(parseDeepLink(`  homy://q/${TOKEN}  `)?.source).toBe('qr');
    expect(parseDeepLink(`\thomy://q/${TOKEN}?source=widget`)?.source).toBe('widget');
    expect(parseDeepLink(` https://h.example/q/${TOKEN} `)?.source).toBe('link');
  });

  it('survives a malformed percent escape instead of throwing a URIError', () => {
    expect(parseDeepLink(`homy://q/${TOKEN}?source=%`)).toEqual({
      kind: 'qr',
      token: TOKEN,
      source: 'qr',
    });
    expect(parseDeepLink(`homy://q/${TOKEN}?source=%zz&other=%E2%82`)?.source).toBe('qr');
    expect(parseDeepLink(`homy://q/${TOKEN}?utm=%&source=widget`)?.source).toBe('widget');
    // A malformed escape inside the token is simply not a token.
    expect(parseDeepLink('homy://q/%')).toBeNull();
    expect(parseDeepLink(`homy://q/${TOKEN}%`)).toBeNull();
  });

  it('finds source among other query parameters', () => {
    expect(parseDeepLink(`homy://q/${TOKEN}?utm=x&source=widget&y=1`)?.source).toBe('widget');
  });

  it('stops at the fragment, which is not part of the query', () => {
    expect(parseDeepLink(`homy://q/${TOKEN}#source=widget`)?.source).toBe('qr');
  });

  it('refuses anything that is not a Homy code', () => {
    expect(parseDeepLink('https://example.com/')).toBeNull();
    expect(parseDeepLink('homy://q/short')).toBeNull();
    expect(parseDeepLink('')).toBeNull();
    expect(parseDeepLink(null)).toBeNull();
    expect(parseDeepLink(undefined)).toBeNull();
  });
});

describe('parseNotificationData', () => {
  it('reads a push payload from the API composer', () => {
    expect(
      parseNotificationData({
        kind: 'kudos',
        householdId: 'h1',
        logId: 'l1',
      }),
    ).toEqual({
      kind: 'notification',
      notification: 'kudos',
      householdId: 'h1',
      choreId: null,
      taskId: null,
      logId: 'l1',
    });
  });

  it('reads a planned-day push, which names no chore', () => {
    expect(parseNotificationData({ kind: 'plan', householdId: 'h1' })).toEqual({
      kind: 'notification',
      notification: 'plan',
      householdId: 'h1',
      choreId: null,
      taskId: null,
      logId: null,
    });
  });

  it('refuses a payload with no household or an unknown kind', () => {
    expect(parseNotificationData({ kind: 'kudos' })).toBeNull();
    expect(parseNotificationData({ kind: 'nonsense', householdId: 'h1' })).toBeNull();
    expect(parseNotificationData(null)).toBeNull();
    expect(parseNotificationData('kudos')).toBeNull();
  });
});

describe('pathForTarget', () => {
  it('sends a scanned token to the QR route with its attribution', () => {
    expect(pathForTarget({ kind: 'qr', token: TOKEN, source: 'widget' })).toBe(
      `/q/${TOKEN}?source=widget`,
    );
  });

  it('sends a reminder and a planned day home, and a kudos to the feed', () => {
    const base = {
      kind: 'notification',
      householdId: 'h1',
      choreId: null,
      taskId: null,
      logId: null,
    } as const;
    expect(pathForTarget({ ...base, notification: 'reminder' })).toBe('/');
    expect(pathForTarget({ ...base, notification: 'plan' })).toBe('/');
    expect(pathForTarget({ ...base, notification: 'kudos' })).toBe('/activity');
  });
});
