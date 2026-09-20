/**
 * The browser's half of `print-sheet.ts`, where printing actually happens.
 *
 * The sheet is opened as its own document rather than printed out of the app,
 * because `@page size: A4; margin: 0` has to be the *document's* rule for the
 * stickers to come out at 60 mm — a print stylesheet layered over a React
 * Native Web tree fights the app's own layout for the same page box.
 *
 * `document.write` on a window this code just opened is the one place it is
 * still the right tool: the document is blank, it is same-origin, and the
 * alternative (`srcdoc`, a blob URL) either loses `window.print` or lands in a
 * different origin depending on the browser.
 */

export const CAN_PRINT_STICKERS = true;

/** `false` when the browser refused the window — a pop-up blocker, usually. */
export function printStickerDocument(html: string): boolean {
  if (typeof window === 'undefined') return false;

  const sheet = window.open('', '_blank');
  if (sheet === null) return false;

  sheet.document.open();
  sheet.document.write(html);
  // The document's own `onload` opens the dialog, so it cannot fire before the
  // symbols have been laid out.
  sheet.document.close();
  sheet.focus();
  return true;
}
