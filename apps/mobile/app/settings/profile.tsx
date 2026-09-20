import type { ReactElement } from 'react';
import { ProfileContainer } from '../../src/features/settings/profile-container';

/** Name, avatar colour, language. */
export default function ProfileSettingsRoute(): ReactElement {
  return <ProfileContainer />;
}
