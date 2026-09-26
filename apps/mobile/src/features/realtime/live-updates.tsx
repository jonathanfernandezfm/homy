import { authClient } from '../../lib/auth-client';
import { useActiveHouseholdId } from '../../state/household-store';
import { useLiveHousehold } from './use-live-household';

/**
 * Other members' changes, arriving while the app is open (`use-live-household.ts`).
 *
 * Mounted once in `app/_layout.tsx`, outside the gate like `HomeScreenSync`: the
 * stream belongs to the active household, not to whichever screen is showing.
 * It waits for a session as well as a household, because the stored household
 * id outlives a sign-out until the gate clears it, and a stream opened without a
 * session would only be refused.
 */
export function LiveUpdates(): null {
  const session = authClient.useSession();
  const householdId = useActiveHouseholdId();
  const signedIn = (session.data?.user.id ?? null) !== null;

  useLiveHousehold(signedIn ? householdId : null);
  return null;
}
