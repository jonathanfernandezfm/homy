import type { LogSource } from '@hofy/domain';

/**
 * One tap, from the moment a finger lands to the moment the success sheet is
 * dismissed — and the optimistic picture the rest of the app draws while it is
 * in flight.
 *
 * Logging is the product (spec §1: "anything slower than open → tap tile is a
 * bug"), so the screen cannot wait for the server before it reacts: the task
 * leaves the Today list and the balance goes up immediately. Which means every
 * one of those changes has to be undoable when the call fails, and *rollback* is
 * the part that quietly rots. So it is not implemented as a sequence of undos at
 * all: the optimistic picture is *derived* from the attempt below, and rolling
 * back is one state transition — `pending` becomes `failed`, and the projection
 * stops hiding the task by itself.
 *
 * Exactly one attempt exists at a time. The success sheet is modal, so a second
 * chore cannot be tapped while one is in flight, and a second tap on the *same*
 * tile — the double tap this guard exists for — is refused rather than sent.
 */

/** The `source` values a client may attribute a log to (spec §1, item 5). */
export type LogAttemptSource = Extract<LogSource, 'app' | 'qr' | 'link' | 'widget'>;

export interface LogTarget {
  /**
   * Identity of the attempt: the same tile tapped twice is the same key, and
   * that is what makes the double-tap guard exact rather than a guess based on
   * timing.
   */
  readonly key: string;
  /** `null` for a sticker, where only the token is known until the API answers. */
  readonly choreId: string | null;
  readonly token: string | null;
  /** As stored (`chore.<key>` for a catalog chore), or `null` for a sticker. */
  readonly choreName: string | null;
  /** What the sheet promises while the call is in flight. */
  readonly points: number | null;
  /** The open task this completes, so Today can hide it at once. */
  readonly taskId: string | null;
  readonly source: LogAttemptSource;
}

export interface LogOutcome {
  readonly logId: string;
  /**
   * As stored; the view translates it. `null` when a sticker named a chore this
   * build has never loaded — a household the reader is in but has not opened yet
   * — in which case the sheet celebrates without naming it rather than guessing.
   */
  readonly choreName: string | null;
  readonly pointsEarned: number;
  readonly passBonus: number;
  /** The logger's balance after the log — authoritative, so nothing is guessed. */
  readonly balance: number;
  /** The run this log is part of, when it is the logger's own and worth saying. */
  readonly streakLength: number | null;
  /**
   * True when the API recognised a double tap and handed back the earlier log
   * (spec §3.1). Kept because it is worth knowing, and deliberately *not*
   * rendered differently: the person tapped once as far as they are concerned.
   */
  readonly duplicate: boolean;
  /**
   * When the answer arrived **on this device**, in epoch ms — the sheet's undo
   * countdown starts here.
   *
   * Not the server's `createdAt`. The two clocks are not the same clock, and a
   * device a few seconds ahead of the server would open the sheet with its eight
   * seconds already spent. A duplicate makes that worse: the log handed back can
   * be most of a minute old, and the person tapping still tapped just now. The
   * API's own day-long window is measured server-side where it belongs.
   */
  readonly answeredAt: number;
}

/**
 * Identity of one attempt, distinct from its `key`.
 *
 * The key says *what* is being logged, and is deliberately reused — it is what
 * the double-tap guard compares. The id says *which time*, so a screen that
 * unmounts late can put back only the attempt it was actually showing rather
 * than whatever happens to be in the slot by then.
 */
let attemptCounter = 0;

export function nextAttemptId(): string {
  attemptCounter += 1;
  return `attempt-${attemptCounter}`;
}

interface AttemptBase {
  readonly id: string;
  readonly target: LogTarget;
}

export type LogAttempt =
  | (AttemptBase & { readonly status: 'pending'; readonly startedAt: number })
  | (AttemptBase & { readonly status: 'done'; readonly outcome: LogOutcome })
  | (AttemptBase & { readonly status: 'failed'; readonly reason: string | null })
  | (AttemptBase & {
      readonly status: 'undone';
      readonly outcome: LogOutcome;
      /** The balance after the points were handed back. */
      readonly balance: number;
    });

/** The attempt key for a tile tapped on Home. */
export function choreAttemptKey(choreId: string): string {
  return `chore:${choreId}`;
}

/** The attempt key for a sticker, scanned or opened as a link. */
export function tokenAttemptKey(token: string): string {
  return `token:${token}`;
}

export interface BeginResult {
  readonly attempt: LogAttempt;
  /**
   * `false` when the tap was swallowed: something is already in flight. The
   * caller must not send a request, and the attempt handed back is the one that
   * was already there.
   */
  readonly accepted: boolean;
}

/**
 * Takes the one attempt slot, or refuses.
 *
 * A settled attempt is replaced without ceremony — the person dismissed the
 * sheet and tapped again, and if that lands inside the API's duplicate window it
 * answers with the log they already have, which renders as the same success.
 */
export function beginAttempt(
  current: LogAttempt | null,
  target: LogTarget,
  startedAt: number,
): BeginResult {
  if (current !== null && current.status === 'pending') {
    return { attempt: current, accepted: false };
  }
  return { attempt: { id: nextAttemptId(), status: 'pending', target, startedAt }, accepted: true };
}

/**
 * Applies an answer only to the attempt that asked for it.
 *
 * A reply belonging to an abandoned attempt — one the person dismissed, or one
 * replaced by a later tap — must not reopen a sheet or move a balance, so every
 * transition below is keyed and silently ignores anything else.
 */
export function completeAttempt(
  current: LogAttempt | null,
  key: string,
  outcome: LogOutcome,
): LogAttempt | null {
  if (current === null || current.status !== 'pending' || current.target.key !== key)
    return current;
  return { id: current.id, status: 'done', target: current.target, outcome };
}

export function failAttempt(
  current: LogAttempt | null,
  key: string,
  reason: string | null,
): LogAttempt | null {
  if (current === null || current.status !== 'pending' || current.target.key !== key)
    return current;
  return { id: current.id, status: 'failed', target: current.target, reason };
}

export function undoAttempt(
  current: LogAttempt | null,
  key: string,
  balance: number,
): LogAttempt | null {
  if (current === null || current.status !== 'done' || current.target.key !== key) return current;
  return {
    id: current.id,
    status: 'undone',
    target: current.target,
    outcome: current.outcome,
    balance,
  };
}

/**
 * Puts the slot back, but only if it still holds the attempt the caller was
 * showing.
 *
 * The success sheet clears the attempt when it goes away, which is the right
 * moment — however it went away, a swipe, a back button, a notification tap. It
 * is the wrong moment if the screen unmounts late: a native transition can
 * finish after the next tile has already been tapped, and an unconditional clear
 * would wipe a log that is in flight, taking the optimistic picture with it.
 */
export function releaseAttempt(current: LogAttempt | null, id: string | null): LogAttempt | null {
  if (current === null || id === null || current.id !== id) return current;
  return null;
}

/** What `tracking.log` and `tracking.logByQr` answer with (spec §4). */
export interface LoggedAnswer {
  readonly log: {
    readonly id: string;
    /** The membership that now owns the log — whichever household it is in. */
    readonly memberId: string;
    readonly createdAt: Date;
  };
  readonly pointsEarned: number;
  readonly passBonus: number;
  readonly balance: number;
  readonly streak: { readonly memberId: string; readonly length: number } | null;
  readonly duplicate: boolean;
}

/**
 * The answer, as the success sheet needs it.
 *
 * Pure, and separate from `use-logger.ts`, because the two interesting decisions
 * in it are both easy to get quietly wrong: which clock the undo countdown runs
 * on, and whose streak is being congratulated. The streak is compared against
 * `log.memberId` — the membership the API just credited — rather than against
 * the household the reader happens to be looking at, which is not the same thing
 * when a sticker belongs to another home.
 */
export function outcomeOf(
  answer: LoggedAnswer,
  choreName: string | null,
  answeredAt: number,
): LogOutcome {
  return {
    logId: answer.log.id,
    choreName,
    pointsEarned: answer.pointsEarned,
    passBonus: answer.passBonus,
    balance: answer.balance,
    streakLength: streakToShow(answer.streak, answer.log.memberId),
    duplicate: answer.duplicate,
    answeredAt,
  };
}

/**
 * The tasks Today must leave out.
 *
 * While the call is in flight the task is gone because the person just did it;
 * once it has landed it is gone because it really is done and the refetch is on
 * its way. A failure puts it straight back, and so does an undo — both simply by
 * no longer being one of these two states.
 */
export function hiddenTaskIds(attempt: LogAttempt | null): readonly string[] {
  if (attempt === null) return [];
  if (attempt.status !== 'pending' && attempt.status !== 'done') return [];
  return attempt.target.taskId === null ? [] : [attempt.target.taskId];
}

/**
 * The balance to show, given the one the query has.
 *
 * `null` in means the balance is not known yet, and no arithmetic can invent it.
 * Once the log has landed, the number the API returned wins outright: it already
 * counts the pass bonus, which nothing on the client could have predicted.
 */
export function projectBalance(
  queryBalance: number | null,
  attempt: LogAttempt | null,
): number | null {
  if (attempt === null) return queryBalance;
  switch (attempt.status) {
    case 'pending':
      return queryBalance === null ? null : queryBalance + (attempt.target.points ?? 0);
    case 'done':
      return attempt.outcome.balance;
    case 'undone':
      return attempt.balance;
    case 'failed':
      return queryBalance;
  }
}

/** Whether a given tile should show itself as busy. */
export function isChoreLogging(attempt: LogAttempt | null, choreId: string): boolean {
  return (
    attempt !== null &&
    attempt.status === 'pending' &&
    attempt.target.key === choreAttemptKey(choreId)
  );
}

/** A run of one is not a streak, and nobody wants to hear about somebody else's. */
export const MIN_STREAK_SHOWN = 2;

/**
 * The streak length worth putting on the success sheet.
 *
 * `tracking.log` answers with the chore's current run whoever holds it, which
 * after a duplicate tap may well be the person who logged it before you. Saying
 * "streak of 4" to somebody else's streak would be a small lie in the one place
 * the app is congratulating you.
 */
export function streakToShow(
  streak: { readonly memberId: string; readonly length: number } | null | undefined,
  memberId: string | null,
): number | null {
  if (streak === null || streak === undefined || memberId === null) return null;
  if (streak.memberId !== memberId) return null;
  return streak.length >= MIN_STREAK_SHOWN ? streak.length : null;
}
