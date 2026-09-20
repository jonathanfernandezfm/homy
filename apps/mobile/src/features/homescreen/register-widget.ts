import { Platform } from 'react-native';
import { registerWidgetTaskHandler } from 'react-native-android-widget';
import { widgetTaskHandler } from './widget-task-handler';

/**
 * Registering the widget's headless task, which has to happen at the very top
 * of the bundle — before any screen exists.
 *
 * Android can ask for the widget while the app is not running at all, and the
 * only thing it has to go on is the task registry
 * (`AppRegistry.registerHeadlessTask`). Registering it from a component would
 * mean the widget stayed blank until somebody opened the app, which is exactly
 * backwards. So `index.js` imports this for its side effect, next to
 * `expo-router/entry`.
 *
 * The `.web.ts` twin does nothing, which is what keeps
 * `react-native-android-widget` out of the web bundle.
 */
if (Platform.OS === 'android') {
  registerWidgetTaskHandler(widgetTaskHandler);
}
