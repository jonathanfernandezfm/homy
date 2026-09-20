/**
 * The four notification switches, optimistically — and with at most one request
 * per switch in flight at a time.
 *
 * Exactly the shape of `features/activity/reaction-drafts.ts`, and for the same
 * two reasons: a switch has to move under the finger (a spinner on a toggle is
 * absurd), and a burst of taps must not become a burst of racing writes whose
 * last answer decides the state. Each key carries what the reader wants
 * (`desired`) and what is on the wire (`sent`); while something is on the wire
 * the wish simply changes, and one follow-up is sent afterwards if the wish
 * moved on.
 *
 * Rolling back is not an operation: the drawn value is *derived* — the draft if
 * there is one, otherwise the server's — so dropping the draft is the whole of
 * it.
 *
 * Pure and free of React: the container keeps this in one `useState` plus a ref
 * (T11 convention) and feeds the requests to its mutation.
 */

/** The four switches on a membership (spec §5). */
export const NOTIFICATION_PREF_KEYS = [
  'notifyActivity',
  'notifyReminders',
  'notifyFairness',
  'notifyKudos',
] as const;

export type NotificationPrefKey = (typeof NOTIFICATION_PREF_KEYS)[number];

export type NotificationPrefs = Readonly<Record<NotificationPrefKey, boolean>>;

interface PrefDraft {
  readonly desired: boolean;
  /** `undefined` means nothing is on the wire for this key right now. */
  readonly sent: boolean | undefined;
}

/** Drafts by key. Absent means "whatever the server says". */
export type PrefDrafts = Readonly<Partial<Record<NotificationPrefKey, PrefDraft>>>;

export const NO_PREF_DRAFTS: PrefDrafts = {};

/** The write a transition asks the caller to make, if any. */
export interface PrefRequest {
  readonly key: NotificationPrefKey;
  readonly value: boolean;
}

export interface PrefTransition {
  readonly drafts: PrefDrafts;
  readonly request: PrefRequest | null;
}

/** What to draw: the draft if there is one, otherwise what the server holds. */
export function effectivePref(
  drafts: PrefDrafts,
  key: NotificationPrefKey,
  server: NotificationPrefs | null,
): boolean {
  const draft = drafts[key];
  if (draft !== undefined) return draft.desired;
  // Nothing known yet: the switches are drawn off while the query is in flight,
  // which is the only honest picture of "we do not know".
  return server?.[key] ?? false;
}

function withDraft(drafts: PrefDrafts, key: NotificationPrefKey, draft: PrefDraft): PrefDrafts {
  return { ...drafts, [key]: draft };
}

function withoutDraft(drafts: PrefDrafts, key: NotificationPrefKey): PrefDrafts {
  if (drafts[key] === undefined) return drafts;
  const next = { ...drafts };
  delete next[key];
  return next;
}

/**
 * One tap on one switch.
 *
 * Asks for a request only when nothing is already in flight for that key;
 * otherwise the wish is recorded and `settlePref` sends it once the outstanding
 * call answers.
 */
export function tapPref(
  drafts: PrefDrafts,
  key: NotificationPrefKey,
  server: NotificationPrefs | null,
): PrefTransition {
  const draft = drafts[key];
  const current = draft === undefined ? effectivePref(drafts, key, server) : draft.desired;
  const desired = !current;

  if (draft !== undefined && draft.sent !== undefined) {
    return { drafts: withDraft(drafts, key, { desired, sent: draft.sent }), request: null };
  }

  return {
    drafts: withDraft(drafts, key, { desired, sent: desired }),
    request: { key, value: desired },
  };
}

/**
 * A write answered successfully.
 *
 * If the wish has not moved, the draft is dropped: the caller has just written
 * the server's own answer into the cache, so the derived value is right without
 * it. If it has moved, exactly one follow-up carries the latest wish.
 */
export function settlePref(drafts: PrefDrafts, key: NotificationPrefKey): PrefTransition {
  const draft = drafts[key];
  if (draft === undefined) return { drafts, request: null };
  if (draft.desired === draft.sent) return { drafts: withoutDraft(drafts, key), request: null };
  return {
    drafts: withDraft(drafts, key, { desired: draft.desired, sent: draft.desired }),
    request: { key, value: draft.desired },
  };
}

/**
 * A write that failed.
 *
 * The draft goes, whatever was queued behind it. After a refusal the client
 * does not know what the server holds, and replaying a queued wish on top of an
 * unknown state is how a switch ends up showing a preference nobody saved.
 */
export function failPref(drafts: PrefDrafts, key: NotificationPrefKey): PrefDrafts {
  return withoutDraft(drafts, key);
}

/** Whether a write for this key is on the wire right now. */
export function isPrefPending(drafts: PrefDrafts, key: NotificationPrefKey): boolean {
  return drafts[key]?.sent !== undefined;
}
