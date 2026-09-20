import type { ReactElement } from 'react';
import { HomeContainer } from '../../src/features/home/home-container';

/** Greeting, today's tasks and the quick-log grid (spec §6). */
export default function HomeRoute(): ReactElement {
  return <HomeContainer />;
}
