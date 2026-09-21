import { parseQrPayload } from '@homy/domain';
import type { LogAttemptSource } from '../logging/log-attempt';

/**
 * Everything the scanner and the `q/[token]` screen have to read from outside
 * the app: a barcode the camera decoded, a code somebody typed, and the
 * parameters of an incoming deep link.
 *
 * Only `parseQrPayload` decides what a token is. Not a second regular expression
 * here, not a `length > 16` check in a screen: the printed sticker, the API's
 * landing page, the widget and the scanner all have to agree about what a valid
 * code is, and the only way they can is by asking the same function (spec §3.1).
 */

/** Where the text came from, which is what decides how the log is attributed. */
export type ScanOrigin = 'camera' | 'manual';

export type ScanReading =
  | { readonly kind: 'token'; readonly token: string; readonly source: LogAttemptSource }
  | { readonly kind: 'invalid' };

/**
 * `qr` is reserved for the camera: it is the only origin that can prove a QR
 * code was actually read. Something typed or pasted is attributed `link`,
 * because that is what it is — a code copied out of a chat or off a sticker by
 * hand. Neither is `app`, which means a tile on Home was tapped.
 */
const SOURCE_FOR_ORIGIN: Readonly<Record<ScanOrigin, LogAttemptSource>> = {
  camera: 'qr',
  manual: 'link',
};

export function readScan(raw: unknown, origin: ScanOrigin): ScanReading {
  const token = parseQrPayload(raw);
  if (token === null) return { kind: 'invalid' };
  return { kind: 'token', token, source: SOURCE_FOR_ORIGIN[origin] };
}

/** Attributions a link is allowed to claim for itself (`lib/deep-links.ts`). */
const LINK_SOURCES: readonly LogAttemptSource[] = ['qr', 'link', 'widget'];

/**
 * Reads `/q/<token>?source=<source>` as the route receives it.
 *
 * The source is only ever written by this app — `+native-intent` puts it there
 * after `parseDeepLink` has decided what the opener was allowed to claim — but
 * on web it is a URL somebody can type, so anything unrecognised falls back to
 * `link`: the humblest of the three, and the truth about a URL of unknown origin.
 */
export function readScanTarget(params: {
  readonly token?: string | string[];
  readonly source?: string | string[];
}): ScanReading {
  const token = parseQrPayload(firstOf(params.token));
  if (token === null) return { kind: 'invalid' };
  const claimed = firstOf(params.source);
  const source = LINK_SOURCES.find((known) => known === claimed) ?? 'link';
  return { kind: 'token', token, source };
}

/** expo-router hands a repeated query parameter over as an array. */
function firstOf(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}
