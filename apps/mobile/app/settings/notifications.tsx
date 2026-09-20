import type { ReactElement } from 'react';
import { NotificationSettingsContainer } from '../../src/features/settings/notification-settings-container';

/** The four per-household toggles (spec §5), and the device permission. */
export default function NotificationSettingsRoute(): ReactElement {
  return <NotificationSettingsContainer />;
}
