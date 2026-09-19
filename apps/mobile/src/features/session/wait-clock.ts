import { QUIET_WAIT_MS, UNREACHABLE_AFTER_MS, type WaitStage } from './gate-state';

/**
 * The gate's two timers, and the thing that decides when they start over.
 *
 * Splitting them out of the component is what makes the interesting part
 * testable. The interesting part is `waitKey`: the timers used to be keyed on
 * "is something still resolving", and better-auth keeps `isPending` true across
 * a refetch — so pressing Retry changed nothing the effect could see, both
 * timers stayed spent, and the gate sat on blank paper until the request
 * settled on its own.
 *
 * Counting attempts fixes that: a retry is a new attempt, a new attempt is a new
 * key, and a new key re-arms the ladder from `quiet`.
 */

export interface WaitIdentity {
  /** Whether the session or the household list is still unanswered. */
  readonly resolving: boolean;
  /** Incremented by every retry, including one pressed mid-wait. */
  readonly attempt: number;
}

/**
 * The identity of the current wait, or `null` when nothing is being waited for.
 *
 * One value rather than two, so the effect that arms the timers has exactly one
 * dependency and cannot be re-armed for the wrong reason — or, as it was, fail
 * to be re-armed for the right one.
 */
export function waitKey(identity: WaitIdentity): string | null {
  return identity.resolving ? `attempt:${identity.attempt}` : null;
}

/**
 * Arms both stage changes and returns the cancel. The caller owns the `quiet`
 * start: scheduling nothing at zero is what "quiet" means.
 */
export function scheduleWaitStages(onStage: (stage: WaitStage) => void): () => void {
  const long = setTimeout(() => onStage('long'), QUIET_WAIT_MS);
  const expired = setTimeout(() => onStage('expired'), UNREACHABLE_AFTER_MS);
  return () => {
    clearTimeout(long);
    clearTimeout(expired);
  };
}
