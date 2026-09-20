import { describe, expect, it } from 'vitest';
import { DEFAULT_INTENT_PATH, resolveNativeIntent } from '../src/lib/native-intent';

const TOKEN = 'a1B2c3D4e5F6g7H8';

/**
 * This is a security boundary, not a convenience: registering `homy://` hands
 * every app and web page on the device the ability to name an in-app route. The
 * cases below are written as "what a hostile URL gets", because that is what the
 * filter is for.
 */
describe('resolveNativeIntent', () => {
  it('opens a sticker, which is the one screen an outside URL may reach', () => {
    expect(resolveNativeIntent(`homy://q/${TOKEN}`)).toEqual({
      kind: 'qr',
      path: `/q/${TOKEN}?source=qr`,
    });
  });

  it('opens the printed sticker URL from any host, as a plain link', () => {
    expect(resolveNativeIntent(`https://casa.example.org/q/${TOKEN}`)).toEqual({
      kind: 'qr',
      path: `/q/${TOKEN}?source=link`,
    });
  });

  it('keeps the attribution only the operating system can claim', () => {
    expect(resolveNativeIntent(`homy://q/${TOKEN}?source=widget`).path).toBe(
      `/q/${TOKEN}?source=widget`,
    );
    // An https URL is a plain link whatever its query says.
    expect(resolveNativeIntent(`https://h.example/q/${TOKEN}?source=widget`).path).toBe(
      `/q/${TOKEN}?source=link`,
    );
  });

  it('sends every other in-app route to the default', () => {
    const hostile = [
      'homy://stickers',
      'homy://settings/profile',
      'homy://household/switch',
      'homy://_design',
      'homy://chore/abc/edit',
      'homy://(tabs)/household',
      `homy://q/${TOKEN}/../../settings/profile`,
      `homy://q/${TOKEN}extra-characters-that-make-it-too-long-to-be-a-token-at-all-really`,
      'homy://q/short',
      'https://casa.example.org/settings/profile',
    ];

    for (const url of hostile) {
      expect(resolveNativeIntent(url), url).toEqual({
        kind: 'default',
        path: DEFAULT_INTENT_PATH,
      });
    }
  });

  it('sends a launch that is not a deep link at all to the default', () => {
    expect(resolveNativeIntent('homy://').kind).toBe('default');
    expect(resolveNativeIntent('exp://192.168.1.5:8081').kind).toBe('default');
    expect(resolveNativeIntent('/').kind).toBe('default');
  });

  it('is total: nothing produces an exception, because a throw here is a crash', () => {
    expect(resolveNativeIntent(null).kind).toBe('default');
    expect(resolveNativeIntent(undefined).kind).toBe('default');
    expect(resolveNativeIntent('').kind).toBe('default');
    expect(resolveNativeIntent('   ').kind).toBe('default');
    expect(resolveNativeIntent(`homy://q/${TOKEN}?source=%`).kind).toBe('qr');
    expect(resolveNativeIntent('%%%').kind).toBe('default');
    expect(resolveNativeIntent(`${'/'.repeat(5_000)}q/${TOKEN}`).kind).toBe('qr');
  });

  it('understands the development form Expo Go and the dev client deliver', () => {
    expect(resolveNativeIntent(`exp://192.168.1.5:8081/--/q/${TOKEN}`).path).toBe(
      `/q/${TOKEN}?source=qr`,
    );
    expect(resolveNativeIntent(`exp://192.168.1.5:8081/--/q/${TOKEN}?source=widget`).path).toBe(
      `/q/${TOKEN}?source=widget`,
    );
    // And still refuses everything else in that form.
    expect(resolveNativeIntent('exp://192.168.1.5:8081/--/settings/profile').kind).toBe('default');
  });

  it('understands a bare in-app path, without letting it name any other route', () => {
    expect(resolveNativeIntent(`/q/${TOKEN}`).path).toBe(`/q/${TOKEN}?source=qr`);
    expect(resolveNativeIntent('/settings/profile').kind).toBe('default');
  });

  it('forgives the whitespace an operating system pads a URL with', () => {
    expect(resolveNativeIntent(`  homy://q/${TOKEN}  `).path).toBe(`/q/${TOKEN}?source=qr`);
  });
});

describe('resolveNativeIntent, tightened', () => {
  it('refuses a bare slug that merely looks like a token', () => {
    // Whatever the OS hands over is a URL. A route name, a campaign slug or a
    // stray identifier is not a sticker, and treating one as a token turns any
    // string of the right length into an API call.
    for (const slug of [
      'notification-primer-x',
      'create-household-draft',
      'a1B2c3D4e5F6g7H8',
      'settings-notifications',
    ]) {
      expect(resolveNativeIntent(slug), slug).toEqual({
        kind: 'default',
        path: DEFAULT_INTENT_PATH,
      });
    }
  });

  it('never reads a development path out of somebody else’s query string', () => {
    // `/--/` only means anything in an Expo development URL. Inside the query of
    // an ordinary web link it is just text somebody typed, and honouring it lets
    // any web page claim the widget attribution.
    const smuggled = `https://evil.example/landing?next=/--/q/${TOKEN}?source=widget`;
    expect(resolveNativeIntent(smuggled)).toEqual({ kind: 'default', path: DEFAULT_INTENT_PATH });
    // This one *is* a sticker URL — any host, any base path, even `/--` — so it
    // opens the sticker screen. What it may not do is claim to be the widget.
    expect(resolveNativeIntent(`https://evil.example/--/q/${TOKEN}?source=widget`)).toEqual({
      kind: 'qr',
      path: `/q/${TOKEN}?source=link`,
    });
  });

  it('still reads the development form from a development scheme', () => {
    expect(resolveNativeIntent(`exp://192.168.1.5:8081/--/q/${TOKEN}`).path).toBe(
      `/q/${TOKEN}?source=qr`,
    );
    expect(resolveNativeIntent(`exp://192.168.1.5:8081/--/q/${TOKEN}?source=widget`).path).toBe(
      `/q/${TOKEN}?source=widget`,
    );
    expect(resolveNativeIntent(`exps://u.expo.dev/--/q/${TOKEN}`).path).toBe(
      `/q/${TOKEN}?source=qr`,
    );
  });

  it('reads no attribution out of a nested query value', () => {
    // The `source` that counts is the top-level one the app itself wrote.
    expect(resolveNativeIntent(`exp://h:8081/--/q/${TOKEN}?next=%3Fsource%3Dwidget`).path).toBe(
      `/q/${TOKEN}?source=qr`,
    );
  });

  it('keeps refusing every other shape, dev scheme or not', () => {
    for (const url of [
      'exp://192.168.1.5:8081/--/settings/profile',
      'exp://192.168.1.5:8081/--/',
      'homy://q/',
      'homy:q/short',
      'mailto:someone@example.org',
      'javascript:alert(1)',
    ]) {
      expect(resolveNativeIntent(url), url).toEqual({
        kind: 'default',
        path: DEFAULT_INTENT_PATH,
      });
    }
  });
});
