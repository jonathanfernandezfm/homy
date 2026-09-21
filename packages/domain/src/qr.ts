/** Chore QR tokens are url-safe base64-ish strings with at least 96 bits of entropy. */
const TOKEN_SOURCE = '[A-Za-z0-9_-]{16,64}';
const TOKEN_ONLY = new RegExp(`^${TOKEN_SOURCE}$`);
const DEEP_LINK = new RegExp(`^homy://q/(${TOKEN_SOURCE})/?(?:[?#][\\s\\S]*)?$`, 'i');
// Any host, any base path: a self-hosted instance answers on its own domain.
const WEB_LINK = new RegExp(
  `^https?://[^\\s/?#]+(?:/[^\\s?#]*?)?/q/(${TOKEN_SOURCE})/?(?:[?#][\\s\\S]*)?$`,
  'i',
);

export const QR_DEEP_LINK_SCHEME = 'homy';

export function isQrToken(value: unknown): value is string {
  return typeof value === 'string' && TOKEN_ONLY.test(value);
}

/**
 * Drops trailing slashes with a plain scan instead of `/\/+$/`, whose
 * backtracking search for a match that never lands goes quadratic on a long
 * run of slashes.
 */
function withoutTrailingSlashes(value: string): string {
  let end = value.length;
  while (end > 0 && value.charCodeAt(end - 1) === 47 /* '/' */) end -= 1;
  return value.slice(0, end);
}

/** The URL encoded onto a printed sticker: `{PUBLIC_URL}/q/{token}`. */
export function buildQrPayload(publicUrl: string, token: string): string {
  if (!isQrToken(token)) throw new RangeError(`Not a QR token: ${token}`);
  return `${withoutTrailingSlashes(publicUrl)}/q/${token}`;
}

export function buildQrDeepLink(token: string): string {
  if (!isQrToken(token)) throw new RangeError(`Not a QR token: ${token}`);
  return `${QR_DEEP_LINK_SCHEME}://q/${token}`;
}

/**
 * Reads a chore token out of whatever the scanner produced: the sticker URL from
 * any host, the `homy://` deep link, or a bare token.
 */
export function parseQrPayload(text: unknown): string | null {
  if (typeof text !== 'string') return null;
  const trimmed = text.trim();
  if (TOKEN_ONLY.test(trimmed)) return trimmed;
  const match = DEEP_LINK.exec(trimmed) ?? WEB_LINK.exec(trimmed);
  return match?.[1] ?? null;
}
