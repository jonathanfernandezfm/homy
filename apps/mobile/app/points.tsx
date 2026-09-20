import type { ReactElement } from 'react';
import { LedgerContainer } from '../src/features/points/ledger-container';

/** The points ledger, reached from the balance on Home (spec §4, `points`). */
export default function PointsRoute(): ReactElement {
  return <LedgerContainer />;
}
