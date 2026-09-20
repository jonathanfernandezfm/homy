/**
 * The name the Android widget is registered under.
 *
 * Deliberately alone in a file with no imports: `app.config.ts` declares the
 * widget to the `react-native-android-widget` config plugin under this name,
 * the headless task handler is handed it back with every action, and
 * `requestWidgetUpdate` addresses it by it. Three places, one string.
 */
export const QUICK_LOG_WIDGET_NAME = 'QuickLog';
