import type { ReactElement } from 'react';
import { LogSuccessContainer } from '../src/features/logging/log-success-container';

/** The success moment: points, streak, and eight seconds of undo (spec §6). */
export default function LogSuccessRoute(): ReactElement | null {
  return <LogSuccessContainer />;
}
