import type { ReactElement } from 'react';
import type { CameraScannerHook, CameraScannerProps } from './camera-scanner';

/**
 * The browser's half of `camera-scanner.tsx`: there is no camera here.
 *
 * Not "there might not be" — deliberately none. Decoding a QR code in a browser
 * needs `BarcodeDetector`, which one engine implements, and the preview is run
 * headless as often as it is looked at. Claiming a scanner and then failing to
 * read anything is worse than saying plainly that this is a browser and offering
 * the code by hand, which is also how the flow is verified here (spec §8).
 *
 * The two files are each other's mirror: same exports, same shapes, and
 * `CameraScannerProps` is imported from the native one so a prop added there
 * cannot be forgotten here.
 */

const NOOP = (): void => {};

export function useCameraScanner(): CameraScannerHook {
  return { capable: false, permission: null, request: NOOP };
}

export function CameraScanner(_props: CameraScannerProps): ReactElement | null {
  return null;
}
