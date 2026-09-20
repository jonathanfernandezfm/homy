/**
 * The logs this run of the app has already sent to the API, by attempt key —
 * `token:<t>` for a sticker, `chore:<id>` for a widget tile or a quick action
 * (`log-attempt.ts`).
 *
 * It exists for one narrow failure. If the session dies while the success sheet
 * for a scanned sticker is open — expired overnight, revoked on another device —
 * the gate sends the reader to sign in, and the `q/[token]` route is still the
 * route they are on. Without this, it would be captured again as "waiting to be
 * resumed", and the next sign-in would log the same chore a second time: minutes
 * later, so the API's sixty-second duplicate guard has long since stopped
 * covering it.
 *
 * It has to live outside the attempt store, because a departure clears that
 * store *before* the capture runs (`features/session/identity.ts`), which is
 * exactly the moment this has to remember something.
 *
 * Bounded, and oldest-out: a person scans a handful of stickers in a session,
 * and an unbounded set in a process that can run for days is a slow leak for no
 * benefit. The cost of forgetting an old token is one re-capture, which is what
 * the code did before this existed.
 */

export const ATTEMPTED_TOKEN_MEMORY = 32;

export interface AttemptedTokens {
  has(key: string): boolean;
  /** `null` is accepted and ignored: there is not always an attempt to record. */
  record(key: string | null): void;
}

export function createAttemptedTokens(limit: number = ATTEMPTED_TOKEN_MEMORY): AttemptedTokens {
  // Insertion-ordered, so the first key is always the oldest.
  const seen = new Set<string>();

  return {
    has: (key) => seen.has(key),
    record: (key) => {
      if (key === null) return;
      if (seen.has(key)) return;
      seen.add(key);
      while (seen.size > limit) {
        const oldest = seen.values().next();
        if (oldest.done === true) break;
        seen.delete(oldest.value);
      }
    },
  };
}
