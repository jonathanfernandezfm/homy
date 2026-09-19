import { parseQrPayload, QR_DEEP_LINK_SCHEME } from '@homy/domain';

/**
 * Everything that can open Homy from outside: a printed QR sticker read by the
 * phone camera, the Android widget, an app-icon quick action, and the tap on a
 * push notification (spec §5 sends `data: { kind, householdId, choreId?, … }`).
 *
 * Parsing lives here rather than in a screen so the routing decision can be
 * unit-tested without a renderer — the one piece of mobile logic that earns a
 * test at this stage (spec §8: "unit tests only for non-trivial view-model
 * logic").
 */

export const DEEP_LINK_SCHEME = QR_DEEP_LINK_SCHEME;

/** A chore token arriving from a sticker, the widget or a quick action. */
export interface QrLinkTarget {
  readonly kind: 'qr';
  readonly token: string;
  /** How the log should be attributed (spec §1, item 5). */
  readonly source: 'qr' | 'link' | 'widget';
}

/** A push notification asking for a particular screen. */
export interface NotificationTarget {
  readonly kind: 'notification';
  readonly notification: PushKind;
  readonly householdId: string;
  readonly choreId: string | null;
  readonly taskId: string | null;
  readonly logId: string | null;
}

export type DeepLinkTarget = QrLinkTarget | NotificationTarget;

/** The `kind` values the API's composer puts in a notification payload (§5). */
export const PUSH_KINDS = ['activity', 'streak_nudge', 'reminder', 'pass', 'kudos'] as const;
export type PushKind = (typeof PUSH_KINDS)[number];

const LOG_SOURCES = ['qr', 'link', 'widget'] as const;
type LogSource = (typeof LOG_SOURCES)[number];

/**
 * `decodeURIComponent` throws a `URIError` on a malformed escape — a lone `%`,
 * `%zz`, a truncated `%E2%82` — and the string being decoded here arrives from
 * outside the app. Whatever cannot be decoded is returned as it came: it will
 * not match a known source either way, and a link nobody can read must still
 * open the chore rather than crash the screen that received it.
 */
function decodeOrRaw(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/** `?source=widget` decides attribution; anything unrecognised is a plain link. */
function readSource(url: string, fallback: LogSource): LogSource {
  const queryStart = url.indexOf('?');
  if (queryStart < 0) return fallback;
  const hashStart = url.indexOf('#', queryStart);
  const query = url.slice(queryStart + 1, hashStart < 0 ? undefined : hashStart);
  for (const pair of query.split('&')) {
    const separator = pair.indexOf('=');
    if (separator < 0) continue;
    if (pair.slice(0, separator) !== 'source') continue;
    const value = decodeOrRaw(pair.slice(separator + 1));
    const match = LOG_SOURCES.find((known) => known === value);
    if (match !== undefined) return match;
  }
  return fallback;
}

/**
 * Reads an incoming URL. Accepts exactly what the domain accepts — the sticker
 * URL from any host, `homy://q/<token>`, or a bare token — so the scanner and
 * the operating system can never disagree about what a valid code is.
 */
export function parseDeepLink(url: string | null | undefined): QrLinkTarget | null {
  if (typeof url !== 'string' || url.length === 0) return null;
  const token = parseQrPayload(url);
  if (token === null) return null;
  // The domain trims before it matches, so the scheme has to be read off the
  // same string it read: a value the OS padded with whitespace is still a deep
  // link, and attributing it as `link` would misreport where the log came from.
  const trimmed = url.trim();
  // A `homy://` URL was handed over by the OS (sticker camera, widget, quick
  // action), which is the only opener allowed to name its own attribution.
  // An https one came from a browser, a chat app or anyone who can type — it
  // is a plain link whatever its query claims.
  if (!trimmed.toLowerCase().startsWith(`${DEEP_LINK_SCHEME}:`)) {
    return { kind: 'qr', token, source: 'link' };
  }
  return { kind: 'qr', token, source: readSource(trimmed, 'qr') };
}

function readString(data: Readonly<Record<string, unknown>>, key: string): string | null {
  const value = data[key];
  return typeof value === 'string' && value.length > 0 ? value : null;
}

/** Reads a push payload into a routing target, or `null` if it is not one. */
export function parseNotificationData(data: unknown): NotificationTarget | null {
  if (data === null || typeof data !== 'object') return null;
  const record = data as Readonly<Record<string, unknown>>;
  const kind = PUSH_KINDS.find((known) => known === record.kind);
  const householdId = readString(record, 'householdId');
  if (kind === undefined || householdId === null) return null;
  return {
    kind: 'notification',
    notification: kind,
    householdId,
    choreId: readString(record, 'choreId'),
    taskId: readString(record, 'taskId'),
    logId: readString(record, 'logId'),
  };
}

/** The in-app path a target should open. Routes are added in T9–T12. */
export function pathForTarget(target: DeepLinkTarget): string {
  if (target.kind === 'qr') return `/q/${target.token}?source=${target.source}`;
  switch (target.notification) {
    case 'reminder':
    case 'pass':
      return '/';
    case 'kudos':
    case 'activity':
    case 'streak_nudge':
      return '/activity';
  }
}
