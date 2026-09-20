import type { ReactElement } from 'react';
import { ActivityContainer } from '../../src/features/activity/activity-container';

/** The feed, grouped by day, with kudos and undo (spec §6). */
export default function ActivityRoute(): ReactElement {
  return <ActivityContainer />;
}
