import type { QueryClient } from '@tanstack/react-query';
import { useHouseholdStore } from '../../state/household-store';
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
 */
export function forgetPreviousIdentity(queryClient: QueryClient): void {
  useHouseholdStore.getState().setActiveHousehold(null);
  useHouseholdDraftStore.getState().clearDraft();
  queryClient.clear();
}
