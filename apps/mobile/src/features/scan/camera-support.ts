/**
 * Whether this build can scan a sticker, and what to say when it cannot.
 *
 * The scanner is the one screen whose feature may simply be absent: the browser
 * preview has no camera module at all, a phone can refuse the permission, and a
 * refusal can be final. Each of those needs a different sentence, and picking the
 * wrong one is how an app ends up telling somebody to check their settings when
 * the real answer is "this is a browser".
 *
 * So the decision is a pure function of two facts, and the screen only has to
 * render five cases.
 */

export type ScannerState =
  /** No camera module in this build — the web preview (`camera-scanner.web.tsx`). */
  | 'unsupported'
  /** The permission has not been read back yet. */
  | 'checking'
  /** Not granted, but the system will still ask. */
  | 'askable'
  /** Refused for good; only the operating system's settings can change it. */
  | 'blocked'
  | 'ready';

export interface ScannerSupport {
  /** Whether a camera module exists at all on this platform. */
  readonly capable: boolean;
  /** `null` until the permission has been read. */
  readonly permission: {
    readonly granted: boolean;
    /** False once the person has refused in a way the system will not re-ask. */
    readonly canAskAgain: boolean;
  } | null;
}

export function scannerState(support: ScannerSupport): ScannerState {
  if (!support.capable) return 'unsupported';
  if (support.permission === null) return 'checking';
  if (support.permission.granted) return 'ready';
  return support.permission.canAskAgain ? 'askable' : 'blocked';
}

/**
 * Whether the manual "type the code" fallback should be offered.
 *
 * Always, except while the camera is working: a code can be read out loud, and a
 * sticker whose QR has been scuffed off a jar still has its token printed under
 * it. It is also the only way this flow can be exercised in the browser preview.
 */
export function offersManualEntry(state: ScannerState): boolean {
  return state !== 'ready';
}
