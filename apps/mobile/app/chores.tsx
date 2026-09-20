import type { ReactElement } from 'react';
import { ManageChoresContainer } from '../src/features/chores/manage-chores-container';

/** Every chore the house keeps, and every one it retired. */
export default function ChoresRoute(): ReactElement {
  return <ManageChoresContainer />;
}
