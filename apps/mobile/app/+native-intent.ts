import { DEFAULT_INTENT_PATH, resolveNativeIntent } from '../src/lib/native-intent';

/**
 * The door every URL from outside the app comes through (expo-router's
 * `NativeIntent`): the sticker camera, the Android widget, an app-icon quick
 * action, a chat message, a web page — anything that can open `homy://`.
 *
 * It is a route file, so it stays thin. The decision is
 * `src/lib/native-intent.ts`, which is pure and unit tested, because "which URLs
 * may open which screens" is exactly the kind of rule that is invisible until it
 * is wrong.
 *
 * Errors are swallowed on purpose: expo-router's own documentation warns that
 * throwing in here can crash the app, and this runs before any screen exists —
 * so there is nothing to show an error on and nowhere to report it. The default
 * route is a safe answer for every input.
 */
export function redirectSystemPath({ path }: { path: string; initial: boolean }): string {
  try {
    return resolveNativeIntent(path).path;
  } catch {
    return DEFAULT_INTENT_PATH;
  }
}
