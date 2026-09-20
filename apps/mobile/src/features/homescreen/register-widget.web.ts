/**
 * The web twin of `register-widget.ts`: a browser has no home screen to put a
 * widget on, and no headless task to register.
 *
 * It exists so that `index.js` can import the registration unconditionally
 * while `react-native-android-widget` — and the native module it reaches for —
 * stays out of the web bundle entirely.
 */

export {};
