import type { ReactElement } from 'react';
import { ScanContainer } from '../src/features/scan/scan-container';

/** The sticker scanner, with a typed-code fallback where there is no camera. */
export default function ScanRoute(): ReactElement {
  return <ScanContainer />;
}
