import type { ReactElement } from 'react';
import { ChoreLogContainer } from '../../src/features/logging/chore-log-container';

/**
 * Where the Android home-screen widget and an app-icon quick action land:
 * `hofy://log/<choreId>?source=widget` (spec §6).
 */
export default function ChoreLogRoute(): ReactElement | null {
  return <ChoreLogContainer />;
}
