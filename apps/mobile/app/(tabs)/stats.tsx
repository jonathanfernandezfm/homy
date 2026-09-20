import type { ReactElement } from 'react';
import { StatsContainer } from '../../src/features/stats/stats-container';

/** Balance gauge, share donut, bars over time, streaks (spec §6). */
export default function StatsRoute(): ReactElement {
  return <StatsContainer />;
}
