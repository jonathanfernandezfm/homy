import { useLocalSearchParams } from 'expo-router';
import type { ReactElement } from 'react';
import { ChoreDetailContainer } from '../../../src/features/chores/chore-detail-container';

/** One chore: its schedule, its history, its sticker. */
export default function ChoreDetailRoute(): ReactElement {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ChoreDetailContainer choreId={id} />;
}
