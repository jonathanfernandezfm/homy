import type { ReactElement } from 'react';
import { QrLogContainer } from '../../src/features/scan/qr-log-container';

/**
 * Where a scanned sticker, the Android widget and an app-icon quick action all
 * land: `hofy://q/<token>`, or the printed `{PUBLIC_URL}/q/<token>` bounced
 * through the API's landing page (spec §3.1).
 */
export default function QrTokenRoute(): ReactElement | null {
  return <QrLogContainer />;
}
