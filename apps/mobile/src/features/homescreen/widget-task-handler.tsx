import type { WidgetTaskHandlerProps } from 'react-native-android-widget';
import { renderQuickLogWidget } from './quick-log-widget';

/**
 * What Android asks Homy for when it wants the widget drawn.
 *
 * This runs as a **headless task**: the launcher wakes the JavaScript bundle
 * with no React tree, no navigation, no session and no i18n instance, gives it
 * a widget id, and expects a picture. Everything it needs was written down by
 * the app in advance (`widget-snapshot.ts`), so the only thing it does is read
 * that and hand back a tree.
 *
 * `WIDGET_CLICK` is listed and does nothing on purpose. Every tap in the widget
 * is an `OPEN_URI` click, which Android carries out itself without ever waking
 * this task — the app opens on `homy://log/<choreId>?source=widget` and logs the
 * chore with a real session behind it. If a future tile ever needed a click
 * action of its own, this is where it would land, and it would still have no
 * session to do it with, which is the point.
 */
export async function widgetTaskHandler(props: WidgetTaskHandlerProps): Promise<void> {
  switch (props.widgetAction) {
    case 'WIDGET_ADDED':
    case 'WIDGET_UPDATE':
    case 'WIDGET_RESIZED':
      props.renderWidget(await renderQuickLogWidget());
      return;
    case 'WIDGET_CLICK':
    case 'WIDGET_DELETED':
      return;
  }
}
