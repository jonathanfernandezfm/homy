import type { QueryClient } from '@tanstack/react-query';
import { useHouseholdStore } from '../../state/household-store';
import { useLogAttemptStore } from '../../state/log-attempt-store';
import { usePendingScanStore } from '../../state/pending-scan-store';
import { useHouseholdDraftStore } from '../onboarding/draft-store';

/**
 * Called the moment the person behind the session changes: after a sign-in,
 * after a sign-up, after a sign-out, and after a session the server has stopped
 * accepting.
 *
 * Everything cached belongs to whoever *was* signed in — their households,
 * their chores, their points. Left in place, the next person would see a flash
 * of somebody else's home before the refetch lands, which is the one mistake a
 * household app must never make.
 *
 * The active household id goes too: it is a pointer into a list this person may
 * not be on. `households.list` picks a new one through `reconcile`. So does the
 * half-written household draft, or the next person to reach "pick your chores"
 * creates a home under a name the last one typed.
 *
 * And so does anything to do with logging a chore: a sticker token waiting to be
 * resumed would be logged under the next person's name, and a success sheet left
 * open would congratulate them for it (`features/logging/pending-scan.ts`).
 */
export interface ForgetOptions {
  /**
   * Keeps the sticker that is waiting to be resumed.
   *
   * Only the two *arrival* call sites pass this — a completed sign-in and a
   * completed sign-up — and only because of what the pending sticker is: an
   * intention this very person expressed a moment ago, when they scanned a QR,
   * were told they needed an account, and went and made one. Dropping it there
   * would mean the sticker worked for everybody except the person who had to
   * sign in first, which is the one case it exists for.
   *
   * Every *departure* — the sign-out button, a revoked session, the gate noticing
   * nobody is signed in — leaves it out and the token is dropped unresumed,
   * because from there on the next session could belong to anybody.
   */
  readonly keepPendingScan?: boolean;
}

export function forgetPreviousIdentity(
  queryClient: QueryClient,
  options: ForgetOptions = {},
): void {
  useHouseholdStore.getState().setActiveHousehold(null);
  useHouseholdDraftStore.getState().clearDraft();
  if (options.keepPendingScan !== true) usePendingScanStore.getState().forget();
  useLogAttemptStore.getState().clear();
  queryClient.clear();
}
