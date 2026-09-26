import { decodeBase64Url, isP256PublicKey } from '../../platform/base64url.js';

/**
 * The push services real browsers hand out endpoints for, matched as the host
 * itself or any subdomain of it:
 *
 * - `fcm.googleapis.com` — Chrome, Chrome on Android, Samsung Internet, Opera
 *   (`/fcm/send/…`, `/wp/…`).
 * - `push.services.mozilla.com` — Firefox (`updates.push.services.mozilla.com`).
 * - `push.apple.com` — Safari, including iOS 16.4+ home-screen apps
 *   (`web.push.apple.com`).
 * - `notify.windows.com` — Edge (`wns2-<region>.notify.windows.com`).
 *
 * Why an allow-list at all: the endpoint is a URL the *client* chose, and this
 * API POSTs to it with a signed, encrypted body. Accepting any https URL would
 * turn every signed-in account into a way to make the server call hosts inside
 * its own network. The cost is that a browser on a push service not listed
 * here cannot subscribe until it is added — a one-line change, and a far
 * better failure than a request forgery.
 */
export const WEB_PUSH_SERVICE_HOSTS = [
  'fcm.googleapis.com',
  'push.services.mozilla.com',
  'push.apple.com',
  'notify.windows.com',
] as const;

/** Real endpoints are a few hundred characters; this is headroom, not a target. */
export const WEB_PUSH_ENDPOINT_MAX = 2048;

/** The `auth` secret of RFC 8291 is exactly 16 bytes. */
const AUTH_SECRET_BYTES = 16;

/** What `PushSubscription.toJSON()` gives, minus the fields this API never reads. */
export interface WebPushSubscription {
  readonly endpoint: string;
  readonly keys: {
    readonly p256dh: string;
    readonly auth: string;
  };
}

function isAllowedHost(hostname: string): boolean {
  // Suffix matching on a dot boundary: `web.push.apple.com` passes,
  // `xpush.apple.com` and `push.apple.com.attacker.io` do not.
  return WEB_PUSH_SERVICE_HOSTS.some(
    (allowed) => hostname === allowed || hostname.endsWith(`.${allowed}`),
  );
}

/**
 * Whether the API may POST to `endpoint`: https on the default port, no
 * credentials, and a host on the push-service allow-list. There are no
 * redirects to worry about past this point — `web-push` sends one request with
 * Node's `https` module, which never follows one.
 */
export function isAllowedPushEndpoint(endpoint: string): boolean {
  if (endpoint.length > WEB_PUSH_ENDPOINT_MAX) return false;
  // `URL` silently drops tabs and newlines, so the string stored would not be
  // the url that was checked.
  if (/[\p{Cc}\s]/u.test(endpoint)) return false;
  let url: URL;
  try {
    url = new URL(endpoint);
  } catch {
    return false;
  }
  // `URL` lower-cases the host and drops an explicit `:443`, so both compare
  // cleanly below; any other port is somebody else's service.
  return (
    url.protocol === 'https:' &&
    url.username === '' &&
    url.password === '' &&
    url.port === '' &&
    isAllowedHost(url.hostname)
  );
}

/**
 * The whole subscription, checked before it is stored: an endpoint the API
 * may call, and keys the payload can actually be encrypted to. A key of the
 * wrong size would only fail later, at every single send.
 */
export function isWebPushSubscription(subscription: WebPushSubscription): boolean {
  return (
    isAllowedPushEndpoint(subscription.endpoint) &&
    isP256PublicKey(subscription.keys.p256dh) &&
    decodeBase64Url(subscription.keys.auth)?.length === AUTH_SECRET_BYTES
  );
}
