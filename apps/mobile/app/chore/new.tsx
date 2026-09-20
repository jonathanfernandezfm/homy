import type { ReactElement } from 'react';
import { ChoreEditorContainer } from '../../src/features/chores/chore-editor-container';

/** The chore editor, opened empty. */
export default function NewChoreRoute(): ReactElement {
  return <ChoreEditorContainer choreId={null} />;
}
