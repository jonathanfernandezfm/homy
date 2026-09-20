import { CameraView, useCameraPermissions } from 'expo-camera';
import { type ReactElement, useCallback } from 'react';
import { StyleSheet } from 'react-native';
import type { ScannerSupport } from './camera-support';

/**
 * The camera, behind an interface thin enough that the browser preview can
 * replace it with nothing (`camera-scanner.web.tsx`).
 *
 * That split is the whole point of this file. `expo-camera` is a native module:
 * importing it from a route that is statically rendered for the web export
 * means bundling a module with no implementation there, and the screen that
 * cannot scan anyway is the screen that breaks the build. Metro picks the `.web`
 * file for the browser, so on web the camera is not imported at all — and the
 * scanner still opens, with its manual fallback.
 */

export interface CameraScannerHook extends ScannerSupport {
  /** Asks the system for the permission. Safe to call when already granted. */
  readonly request: () => void;
}

export function useCameraScanner(): CameraScannerHook {
  const [permission, requestPermission] = useCameraPermissions();
  const request = useCallback(() => {
    void requestPermission();
  }, [requestPermission]);

  return {
    capable: true,
    permission:
      permission === null
        ? null
        : { granted: permission.granted, canAskAgain: permission.canAskAgain },
    request,
  };
}

export interface CameraScannerProps {
  /** The decoded payload of a QR code. Called on every frame that reads one. */
  readonly onScan: (data: string) => void;
  /** Stops handing frames over once a code has been taken. */
  readonly paused: boolean;
}

export function CameraScanner({ onScan, paused }: CameraScannerProps): ReactElement {
  return (
    <CameraView
      style={StyleSheet.absoluteFill}
      facing="back"
      // Only QR: a supermarket barcode on the flour bag behind the sticker is
      // not a chore, and every extra format is another thing to decode per frame.
      barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
      onBarcodeScanned={paused ? undefined : ({ data }) => onScan(data)}
    />
  );
}
