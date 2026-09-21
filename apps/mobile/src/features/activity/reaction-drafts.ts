import type { ReactionEmoji } from '@homy/domain';

/**
 * Kudos, optimistically — and with at most one request per burst of taps.
 *
 * A thank-you has to appear the instant it is tapped: it is one emoji, the feed
 * is a list somebody is scrolling, and a spinner on a heart is absurd. But an
 * optimistic toggle has two failure modes that are easy to ship by accident:
 *
 * 1. **A tap storm sends a request each.** Five taps in a second are five calls
 *    racing one another, and whichever answers last wins — which may not be
 *    what the finger last asked for.
 * 2. **A failure leaves the lie on screen.** The call is refused, and the emoji
 *    stays lit because nothing put it back.
 *
 * So the state here is a *draft* per log: what the reader wants (`desired`) and
 * what is currently on the wire (`sent`). While something is on the wire no new
 * request is made — the draft simply changes — and when the answer comes back,
 * one follow-up request is made if and only if the wish has moved on since.
 * That is the coalescing: N taps produce at most 2 requests, and the last one
 * always carries the last wish.
 *
 * Rolling back is the same idea as `log-attempt.ts`: nothing is un-applied by
 * hand. The drawn value is *derived* — the draft if there is one, otherwise the
 * server's — so dropping the draft is the whole of the rollback.
 *
 * Pure and free of React: the container keeps this in one `useState` and feeds
 * the commands to its mutation.
 */

export interface ReactionDraft {
  /** What the reader last asked for; `null` means "take my thanks back". */
  readonly desired: ReactionEmoji | null;
  /**
   * What is on the wire right now. `undefined` means nothing is — a draft can
   * outlive its request while a second tap waits for the first to answer.
   */
  readonly sent: ReactionEmoji | null | undefined;
}

/** Drafts by log id. Absent means "whatever the server says". */
export type ReactionDrafts = Readonly<Record<string, ReactionDraft>>;

export const NO_REACTION_DRAFTS: ReactionDrafts = {};

/** The request a transition asks the caller to make, if any. */
export interface ReactionRequest {
  readonly logId: string;
  /** `null` removes the reader's kudos (the API takes `emoji: null`). */
  readonly emoji: ReactionEmoji | null;
}

export interface ReactionTransition {
  readonly drafts: ReactionDrafts;
  readonly request: ReactionRequest | null;
}

/** What to draw: the draft if there is one, otherwise what the server holds. */
export function effectiveReaction(
  drafts: ReactionDrafts,
  logId: string,
  serverEmoji: ReactionEmoji | null,
): ReactionEmoji | null {
  const draft = drafts[logId];
  return draft === undefined ? serverEmoji : draft.desired;
}

/** Tapping the emoji you already left takes it back; any other one replaces it. */
export function toggledReaction(
  current: ReactionEmoji | null,
  tapped: ReactionEmoji,
): ReactionEmoji | null {
  return current === tapped ? null : tapped;
}

function withDraft(drafts: ReactionDrafts, logId: string, draft: ReactionDraft): ReactionDrafts {
  return { ...drafts, [logId]: draft };
}

function withoutDraft(drafts: ReactionDrafts, logId: string): ReactionDrafts {
  if (drafts[logId] === undefined) return drafts;
  const next = { ...drafts };
  delete next[logId];
  return next;
}

export interface TapKudosInput {
  readonly logId: string;
  readonly emoji: ReactionEmoji;
  /** The reader's kudos as the server last reported it. */
  readonly serverEmoji: ReactionEmoji | null;
}

/**
 * One tap on one emoji.
 *
 * Asks for a request only when nothing is already in flight for that log;
 * otherwise the wish is recorded and `settleKudos` will send it once the
 * outstanding call answers.
 */
export function tapKudos(drafts: ReactionDrafts, input: TapKudosInput): ReactionTransition {
  const draft = drafts[input.logId];
  const current = draft === undefined ? input.serverEmoji : draft.desired;
  const desired = toggledReaction(current, input.emoji);

  if (draft !== undefined && draft.sent !== undefined) {
    // Something is on the wire. Record the wish; do not race it.
    return { drafts: withDraft(drafts, input.logId, { desired, sent: draft.sent }), request: null };
  }

  return {
    drafts: withDraft(drafts, input.logId, { desired, sent: desired }),
    request: { logId: input.logId, emoji: desired },
  };
}

/**
 * A request answered successfully.
 *
 * If the wish has not moved, the draft is dropped entirely: the caller has just
 * written the server's own answer into the cache, so the derived value is right
 * without it. If it has moved, one follow-up request carries the latest wish —
 * and only one, however many taps landed while the first was travelling.
 */
export function settleKudos(drafts: ReactionDrafts, logId: string): ReactionTransition {
  const draft = drafts[logId];
  if (draft === undefined) return { drafts, request: null };
  if (draft.desired === draft.sent) return { drafts: withoutDraft(drafts, logId), request: null };
  return {
    drafts: withDraft(drafts, logId, { desired: draft.desired, sent: draft.desired }),
    request: { logId, emoji: draft.desired },
  };
}

/**
 * A request that failed.
 *
 * The draft goes, whatever it had queued behind it. After a refusal the client
 * does not know what the server holds, and replaying a queued wish on top of an
 * unknown state is how a heart ends up lit for a thank-you that was never
 * written. Back to the server's value, and the reader can tap again.
 */
export function failKudos(drafts: ReactionDrafts, logId: string): ReactionDrafts {
  return withoutDraft(drafts, logId);
}

/** Whether a request for this log is on the wire right now. */
export function isReactionPending(drafts: ReactionDrafts, logId: string): boolean {
  return drafts[logId]?.sent !== undefined;
}
