/**
 * Where a tapped notification is allowed to take somebody.
 *
 * A push payload is untrusted input. It arrives from the operating system,
 * which got it from Expo's push service, which got it from whatever server the
 * app is pointed at — and on a self-hosted product that is a server the reader
 * chose, not one this code knows. A malformed `data` bag, a `kind` nobody
 * wrote, a `householdId` belonging to a house this person was removed from
 * yesterday: all three are ordinary, and none of them may reach a query.
 *
 * So this is the same discipline as `lib/native-intent.ts`, for the same
 * reason: **pure and total**. Every input — `undefined`, a string, an array, a
 * bag with a prototype-polluting key — produces a decision rather than an
 * exception, and the decision is one of three in-app paths. A throw here would
 * crash the app during a cold start from a notification, which is exactly the
 * moment nobody can report.
 *
 * Nothing here navigates or switches households. It answers "where does this
 * one belong", and `push-registration.tsx` does it.
 */

/** The six things the API ever pushes (`notifications/application/ports.ts`). */
export const NOTIFICATION_KINDS = [
  'activity',
  'streak_nudge',
  'pass',
  'kudos',
  'reminder',
  'plan',
] as const;

export type NotificationKind = (typeof NOTIFICATION_KINDS)[number];

/**
 * The only routes a notification may open.
 *
 * Deliberately three, and deliberately not the chore detail or a task: a tap
 * should land where the thing it is about can be *acted on*. A reminder and a
 * handed-over turn both end in logging the chore, which is one tap on Home
 * (spec §1, principle 1). Somebody logging a chore and somebody thanking you
 * for one are both entries in the feed. A streak nudge is about how the load is
 * sitting, which is the stats screen — it is the only place the word "streak"
 * appears at all.
 */
export type NotificationPath = '/' | '/activity' | '/stats';

const PATH_FOR_KIND: Readonly<Record<NotificationKind, NotificationPath>> = {
  activity: '/activity',
  kudos: '/activity',
  streak_nudge: '/stats',
  pass: '/',
  reminder: '/',
  // Somebody put chores into your day: they are waiting in Today.
  plan: '/',
};

export interface NotificationTarget {
  /** `null` when the payload named no kind this build understands. */
  readonly kind: NotificationKind | null;
  /**
   * The household the notification is about, when the payload carried something
   * that could be one. Still only a *claim*: whether the reader is in it is
   * decided against their own household list by `householdToActivate`.
   */
  readonly householdId: string | null;
  readonly path: NotificationPath;
}

/** What an unreadable payload resolves to: Home, and nothing switched. */
export const DEFAULT_NOTIFICATION_TARGET: NotificationTarget = {
  kind: null,
  householdId: null,
  path: '/',
};

/** Matches `idSchema` on the API (`platform/trpc.ts`): 1–128, no control characters. */
const ID_MAX_LENGTH = 128;

function readId(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  if (value.length === 0 || value.length > ID_MAX_LENGTH) return null;
  return /\p{Cc}/u.test(value) ? null : value;
}

function readKind(value: unknown): NotificationKind | null {
  return NOTIFICATION_KINDS.find((kind) => kind === value) ?? null;
}

/**
 * `expo-notifications` hands the payload back as `content.data`, which is
 * whatever JSON the server sent. Arrays and `null` are objects to `typeof`, and
 * neither is a bag of fields.
 */
function readBag(payload: unknown): Record<string, unknown> | null {
  if (payload === null || typeof payload !== 'object' || Array.isArray(payload)) return null;
  return payload as Record<string, unknown>;
}

/**
 * Reads a push payload into the one screen it may open.
 *
 * A recognised `kind` decides the path; anything else lands on Home. The
 * household id is read independently, because a payload can name a valid house
 * and an unknown kind — a newer server pushing something this build has no
 * screen for — and switching to the right home before showing Home is still
 * better than ignoring it.
 */
export function resolveNotificationTarget(payload: unknown): NotificationTarget {
  const bag = readBag(payload);
  if (bag === null) return DEFAULT_NOTIFICATION_TARGET;

  const kind = readKind(bag.kind);
  return {
    kind,
    householdId: readId(bag.householdId),
    path: kind === null ? '/' : PATH_FOR_KIND[kind],
  };
}

/**
 * Which household the app should be looking at after this tap, given the ones
 * this person is actually a member of.
 *
 * The list is the authority, never the payload. A notification about a
 * household somebody has since left — or one addressed to a token that changed
 * hands with the phone — must not repoint the app at a household id that every
 * following query would be refused for (spec §9). In that case the current
 * household stands, and the tap simply opens the screen.
 */
export function householdToActivate(
  target: NotificationTarget,
  availableIds: readonly string[],
  currentId: string | null,
): string | null {
  const claimed = target.householdId;
  if (claimed === null || !availableIds.includes(claimed)) return currentId;
  return claimed;
}
