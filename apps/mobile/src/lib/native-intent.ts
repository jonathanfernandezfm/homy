import { DEEP_LINK_SCHEME, parseChoreLogLink, parseDeepLink, pathForTarget } from './deep-links';

/**
 * What a URL handed to the app from outside is allowed to open.
 *
 * Registering a scheme hands anything on the device — a web page, a chat
 * message, another app — the power to open `hofy://<anything>`, and expo-router
 * will happily match that against the route table. That is how a link ends up
 * deep inside a flow it has no business in: `hofy://q/[token]` is the one screen
 * a stranger's URL is meant to reach, and it is the *only* one this returns.
 *
 * Everything else goes to the default route, where the session gate decides what
 * the person is allowed to see. Not the `+not-found` screen: a URL nobody
 * understands is not the reader's mistake, and landing them at home is the
 * kindest answer that gives nothing away.
 *
 * Deliberately an allowlist of *shapes* rather than a denylist of paths: a route
 * added later is unreachable from outside until somebody decides it should be,
 * which is the right default for a door that anybody can knock on.
 *
 * There are two shapes, and the second one was added with the Android widget:
 * `hofy://log/<choreId>?source=widget`, written only by a widget tile or an
 * app-icon quick action (`lib/deep-links.ts` explains why it names an id rather
 * than a sticker token). Both end on a screen that logs one chore and shows the
 * same success sheet, and neither decides on its own whether the reader may:
 * the API refuses a chore in a household they are not an active member of.
 */

/** Where an unrecognised link lands. */
export const DEFAULT_INTENT_PATH = '/';

export type NativeIntentKind = 'qr' | 'chore' | 'default';

export interface NativeIntentDecision {
  readonly kind: NativeIntentKind;
  /** The in-app path expo-router should navigate to. */
  readonly path: string;
}

const DEFAULT_DECISION: NativeIntentDecision = { kind: 'default', path: DEFAULT_INTENT_PATH };

/** Expo Go and the dev client put the app's own path after this marker. */
const DEV_PATH_MARKER = '/--/';

/** The schemes that marker means anything in. Nowhere else is it a marker. */
const DEV_SCHEMES: readonly string[] = ['exp', 'exps'];

const SCHEME = /^([a-z][a-z0-9+.-]*):/i;

function schemeOf(url: string): string | null {
  return SCHEME.exec(url)?.[1]?.toLowerCase() ?? null;
}

function withoutLeadingSlashes(value: string): string {
  let start = 0;
  while (start < value.length && value.charCodeAt(start) === 47 /* '/' */) start += 1;
  return value.slice(start);
}

/** Where the query or the fragment starts, or `-1` when there is neither. */
function suffixStart(url: string): number {
  const query = url.indexOf('?');
  const hash = url.indexOf('#');
  if (query < 0) return hash;
  return hash < 0 ? query : Math.min(query, hash);
}

/**
 * The app's own path out of an Expo development URL
 * (`exp://192.168.1.5:8081/--/q/<token>?source=widget`), rewritten onto the
 * app's scheme so the *domain* parser still decides what a token is.
 *
 * The marker is looked for in the **path only**. In a query value it is text
 * somebody typed — `https://…/landing?next=/--/q/<token>?source=widget` is a web
 * page's parameter, not a deep link — and rewriting on it let any web page hand
 * itself an attribution that only the operating system can give.
 */
function devPathOf(url: string): string | null {
  const cut = suffixStart(url);
  const path = cut < 0 ? url : url.slice(0, cut);
  const suffix = cut < 0 ? '' : url.slice(cut);
  const marker = path.indexOf(DEV_PATH_MARKER);
  if (marker < 0) return null;
  const tail = withoutLeadingSlashes(path.slice(marker + DEV_PATH_MARKER.length));
  return tail.length === 0 ? null : `${DEEP_LINK_SCHEME}://${tail}${suffix}`;
}

/**
 * The one form worth handing to the parser, or nothing.
 *
 * A URL is what an operating system delivers, so a string with no scheme and no
 * leading slash is not one and is not considered — which is the whole reason
 * this returns a list at all rather than trying the raw string. The domain
 * parser also accepts a *bare token*, on purpose, because somebody may type one
 * into the scanner; letting that reach here meant any 16-character slug an app
 * or a web page passed in became a chore to log.
 */
function candidateOf(url: string): string | null {
  const scheme = schemeOf(url);

  if (scheme === null) {
    // A runtime may hand over the in-app path on its own.
    if (!url.startsWith('/')) return null;
    const tail = withoutLeadingSlashes(url);
    return tail.length === 0 ? null : `${DEEP_LINK_SCHEME}://${tail}`;
  }

  if (DEV_SCHEMES.includes(scheme)) return devPathOf(url);

  // `hofy://q/<token>` from the sticker camera, the widget or a quick action,
  // and the printed `https://…/q/<token>` bounced through the API's landing page.
  return url;
}

/**
 * Reads an incoming URL into the one path it may open.
 *
 * Total: every input, including nonsense, a malformed escape and an empty
 * string, produces a decision rather than an exception. A throw here crashes the
 * app before any screen exists (`NativeIntent` in expo-router).
 */
export function resolveNativeIntent(url: string | null | undefined): NativeIntentDecision {
  if (typeof url !== 'string') return DEFAULT_DECISION;
  const trimmed = url.trim();
  if (trimmed.length === 0) return DEFAULT_DECISION;

  const candidate = candidateOf(trimmed);
  if (candidate === null) return DEFAULT_DECISION;

  // The widget's own shape first: it is the narrower of the two — one scheme,
  // one host, an id that has to look like an id — so nothing else can fall into
  // it by accident, and a sticker token can never be read as a chore id.
  const chore = parseChoreLogLink(candidate);
  if (chore !== null) return { kind: 'chore', path: pathForTarget(chore) };

  const target = parseDeepLink(candidate);
  return target === null ? DEFAULT_DECISION : { kind: 'qr', path: pathForTarget(target) };
}
