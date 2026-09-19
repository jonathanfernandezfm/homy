import type { ReactElement } from 'react';
import { WelcomeContainer } from '../../src/features/auth/welcome-container';

/** The first screen anybody sees. */
export default function WelcomeRoute(): ReactElement {
  return <WelcomeContainer />;
}
