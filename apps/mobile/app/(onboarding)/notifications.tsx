import type { ReactElement } from 'react';
import { NotificationPrimerContainer } from '../../src/features/onboarding/notification-primer-container';

/** Asks before the OS does, so a "no" is not permanent. */
export default function NotificationPrimerRoute(): ReactElement {
  return <NotificationPrimerContainer />;
}
