import * as QuickActions from 'expo-quick-actions';
import { Platform } from 'react-native';
import { requestWidgetUpdate } from 'react-native-android-widget';
import { renderQuickLogWidget } from '../features/homescreen/quick-log-widget';
import { QUICK_LOG_WIDGET_NAME } from '../features/homescreen/widget-name';
import type { ChosenShortcut, HomeScreenShortcut, Unsubscribe } from './home-screen-types';

/**
 * The two surfaces Homy puts outside itself: the Android home-screen widget and
 * the long-press menu on the app icon (spec §6).
 *
 * The native half. Its mirror, `home-screen.web.ts`, exports the same names and
 * answers honestly that a browser has neither — the same arrangement as
 * `push.ts`/`push.web.ts` and `print-sheet.ts`/`print-sheet.web.ts`, and for the
 * same reason: the web bundle must never carry `react-native-android-widget` or
 * reach for a native module that is not there.
 *
 * Nothing here decides *what* to show. The picture comes from the snapshot
 * (`features/homescreen/widget-snapshot.ts`) and the list from
 * `buildShortcutItems`; this file is the plumbing between those and the OS.
 */

/** Android only. iOS widgets are WidgetKit, which needs macOS (spec §6). */
export const CAN_SHOW_WIDGET = Platform.OS === 'android';

/** Both mobile platforms have a launcher menu; a browser does not. */
export const CAN_SET_SHORTCUTS = Platform.OS === 'android' || Platform.OS === 'ios';

/**
 * Redraws every instance of the widget on the home screen from whatever the
 * snapshot now says.
 *
 * Silent on failure, deliberately. A widget that is a few minutes stale is a
 * small disappointment; an error banner on Home because the launcher was busy
 * is a bug. `widgetNotFound` is the ordinary case — most people never add one.
 */
export async function refreshWidget(): Promise<void> {
  if (!CAN_SHOW_WIDGET) return;
  try {
    await requestWidgetUpdate({
      widgetName: QUICK_LOG_WIDGET_NAME,
      renderWidget: () => renderQuickLogWidget(),
      widgetNotFound: () => {
        // Nobody has added one. Nothing to clean up: the app writes the
        // snapshot regardless, so a widget added later draws immediately.
      },
    });
  } catch {
    // Left as it was.
  }
}

/** Publishes the long-press menu, replacing whatever was there. */
export async function publishShortcuts(items: readonly HomeScreenShortcut[]): Promise<void> {
  if (!CAN_SET_SHORTCUTS) return;
  try {
    await QuickActions.setItems(
      items.map((item) => ({
        id: item.id,
        title: item.title,
        ...(item.subtitle === null ? {} : { subtitle: item.subtitle }),
        /**
         * A resource name, not a path. Android resolves it against the mipmaps
         * the `expo-quick-actions` config plugin generated from
         * `assets/shortcuts/`. iOS gets none: it would read an unknown name as
         * a template image in the bundle, find nothing, and draw an empty icon
         * well beside every item — and no `iosIcons` are declared, because a
         * one-colour template cannot be a painted tile.
         */
        ...(Platform.OS === 'android' ? { icon: item.icon } : {}),
        params: { ...item.params },
      })),
    );
  } catch {
    // A launcher that refuses shortcuts simply has none.
  }
}

/** Calls back when somebody chooses one, including the one that launched us. */
export function subscribeToShortcuts(onChosen: (action: ChosenShortcut) => void): Unsubscribe {
  if (!CAN_SET_SHORTCUTS) return () => undefined;
  const initial = QuickActions.initial;
  if (initial !== undefined && initial !== null) onChosen(initial);
  const subscription = QuickActions.addListener((action) => {
    onChosen(action);
  });
  return () => {
    subscription.remove();
  };
}
