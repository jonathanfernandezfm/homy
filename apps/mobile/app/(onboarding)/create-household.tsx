import type { ReactElement } from 'react';
import { CreateHouseholdContainer } from '../../src/features/onboarding/create-household-container';

/** Name and time zone; the household itself is created on the next screen. */
export default function CreateHouseholdRoute(): ReactElement {
  return <CreateHouseholdContainer />;
}
