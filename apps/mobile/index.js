/**
 * The app's entry point.
 *
 * It used to be `expo-router/entry` directly, named in `package.json`. The
 * Android home-screen widget is why it is a file now: Android can ask for the
 * widget to be drawn while the app is not running, and the handler for that has
 * to be registered on the bundle itself rather than by a component that may
 * never mount (`src/features/homescreen/register-widget.ts`).
 *
 * Order matters. `expo-router/entry` registers the root component; the widget
 * registration is a side-effect import beside it, and resolves to a file that
 * does nothing on web.
 */
import 'expo-router/entry';
import './src/features/homescreen/register-widget';
