import type { ChosenShortcut, HomeScreenShortcut, Unsubscribe } from './home-screen-types';

/**
 * Home-screen surfaces, in a browser: there are none.
 *
 * Not "there might not be" — deliberately none, exactly like push
 * (`lib/push.web.ts`) and printing (`features/stickers/print-sheet.web.ts`). A
 * browser tab has no launcher icon to long-press and no home screen to put a
 * widget on; a progressive-web-app shortcut is a different thing with a
 * different lifecycle, and pretending otherwise would put a promise on the
 * settings screen that the preview cannot keep.
 *
 * The two files are each other's mirror: same exports, same shapes. This one
 * also keeps `react-native-android-widget` out of the web bundle entirely,
 * which is the other half of why it exists.
 */

export const CAN_SHOW_WIDGET = false;

export const CAN_SET_SHORTCUTS = false;

export async function refreshWidget(): Promise<void> {
  // Nothing to redraw.
}

export async function publishShortcuts(_items: readonly HomeScreenShortcut[]): Promise<void> {
  // Nowhere to publish them.
}

export function subscribeToShortcuts(_onChosen: (action: ChosenShortcut) => void): Unsubscribe {
  return () => {
    // No shortcuts, so none is ever chosen.
  };
}
