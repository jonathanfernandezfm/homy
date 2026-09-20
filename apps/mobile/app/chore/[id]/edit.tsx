import { useLocalSearchParams } from 'expo-router';
import type { ReactElement } from 'react';
import { ChoreEditorContainer } from '../../../src/features/chores/chore-editor-container';

/** Name, icon, area, effort, recurrence, assignment, reminder. */
export default function ChoreEditRoute(): ReactElement {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ChoreEditorContainer choreId={id} />;
}
