import type { ReactElement } from 'react';
import { HouseholdContainer } from '../../src/features/household/household-container';

/** Members, invite code, the home's own settings, and the way out (spec §6). */
export default function HouseholdRoute(): ReactElement {
  return <HouseholdContainer />;
}
