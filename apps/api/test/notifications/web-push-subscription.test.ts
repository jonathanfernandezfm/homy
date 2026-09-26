import { describe, expect, it } from 'vitest';
import {
  isAllowedPushEndpoint,
  isWebPushSubscription,
} from '../../src/notifications/application/web-push-subscription.js';

/** 65 bytes: an uncompressed P-256 point, the shape a browser hands over. */
const P256DH =
  'BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM';
/** 16 bytes. */
const AUTH = 'tBHItJI5svbpez7KI4CCXg';

const subscription = (endpoint: string, keys = { p256dh: P256DH, auth: AUTH }) => ({
  endpoint,
  keys,
});

describe('isAllowedPushEndpoint', () => {
  // What real browsers hand out: Chrome/Android/Samsung (FCM), Firefox
  // (autopush), Safari incl. iOS home-screen apps (APNs web), Edge (WNS).
  it.each([
    'https://fcm.googleapis.com/fcm/send/dQw4w9WgXcQ:APA91bE',
    'https://fcm.googleapis.com/wp/dQw4w9WgXcQ',
    'https://updates.push.services.mozilla.com/wpush/v2/gAAAAABk',
    'https://web.push.apple.com/QGuQyavXutnMQtb2JYaYGu',
    'https://wns2-par02p.notify.windows.com/w/?token=BQYAAAB',
    'https://FCM.googleapis.com/fcm/send/abc',
    'https://fcm.googleapis.com:443/fcm/send/abc',
  ])('accepts %s', (endpoint) => {
    expect(isAllowedPushEndpoint(endpoint)).toBe(true);
  });

  // The API POSTs to this url on the user's behalf, so anything that is not a
  // real push service is a way to make it call somewhere it should not.
  it.each([
    ['plain http', 'http://fcm.googleapis.com/fcm/send/abc'],
    ['another scheme', 'ftp://fcm.googleapis.com/fcm/send/abc'],
    ['an unknown host', 'https://push.example.com/abc'],
    ['a suffix that is not on a dot boundary', 'https://xpush.apple.com/abc'],
    ['an allowed name used as a prefix', 'https://web.push.apple.com.attacker.io/abc'],
    ['an allowed name inside another label', 'https://evilpush.apple.com.attacker.io/abc'],
    ['a loopback address', 'https://127.0.0.1/abc'],
    ['an internal hostname', 'https://localhost/abc'],
    ['a metadata address', 'https://169.254.169.254/latest/meta-data'],
    ['credentials', 'https://user:pass@fcm.googleapis.com/fcm/send/abc'],
    ['a non-default port', 'https://fcm.googleapis.com:8443/fcm/send/abc'],
    ['a trailing-dot host', 'https://fcm.googleapis.com./fcm/send/abc'],
    ['a newline the URL parser would drop', 'https://fcm.googleapis.com/fcm/\nsend/abc'],
    ['not a url at all', 'fcm.googleapis.com/fcm/send/abc'],
    ['an overlong url', `https://fcm.googleapis.com/fcm/send/${'a'.repeat(2048)}`],
  ])('refuses %s', (_label, endpoint) => {
    expect(isAllowedPushEndpoint(endpoint)).toBe(false);
  });
});

describe('isWebPushSubscription', () => {
  const ENDPOINT = 'https://web.push.apple.com/QGuQyavXutnMQtb2JYaYGu';

  it('accepts what PushSubscription.toJSON() gives', () => {
    expect(isWebPushSubscription(subscription(ENDPOINT))).toBe(true);
  });

  it('refuses an endpoint outside the allow-list', () => {
    expect(isWebPushSubscription(subscription('https://push.example.com/abc'))).toBe(false);
  });

  it.each([
    ['a short p256dh', { p256dh: P256DH.slice(0, 80), auth: AUTH }],
    ['a p256dh in the standard alphabet', { p256dh: `${P256DH.slice(0, 85)}+/`, auth: AUTH }],
    ['a compressed p256dh', { p256dh: `A${P256DH.slice(1)}`, auth: AUTH }],
    ['a short auth secret', { p256dh: P256DH, auth: AUTH.slice(0, 20) }],
    ['a long auth secret', { p256dh: P256DH, auth: `${AUTH}AAAA` }],
    ['an empty auth secret', { p256dh: P256DH, auth: '' }],
  ])('refuses %s', (_label, keys) => {
    expect(isWebPushSubscription(subscription(ENDPOINT, keys))).toBe(false);
  });
});
