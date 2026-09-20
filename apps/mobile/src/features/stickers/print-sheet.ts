/**
 * Printing, on a device: there is none.
 *
 * Not "there might not be" — deliberately none, the same way the scanner has no
 * camera in the browser (`features/scan/camera-scanner.web.tsx`). React Native
 * has no printing API of its own, and reaching a printer from a phone means an
 * `expo-print` build that cannot be produced or verified on the machine this
 * app is being written on (spec §8, "no Android SDK / no macOS").
 *
 * So the app says so, in words, and points at the browser — which really can
 * print the sheet, at exactly 60 mm. Claiming a print button and then failing
 * at the share sheet would be worse than an honest sentence.
 *
 * The two files are each other's mirror: same exports, same shapes.
 */

/** Whether this build can put the sheet in front of a printer. */
export const CAN_PRINT_STICKERS = false;

/** `false` means nothing was opened; the caller shows why. */
export function printStickerDocument(_html: string): boolean {
  return false;
}
