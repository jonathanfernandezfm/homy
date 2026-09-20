import type { ExpoConfig } from 'expo/config';

/**
 * Homy's Expo config. Written as TypeScript rather than `app.json` because the
 * bundle identifiers are placeholders a self-hoster is expected to replace, and
 * a commented file is the only place to say so.
 */

/** Where the app looks for the API when nothing is configured (spec §7). */
const DEFAULT_API_URL = 'http://localhost:3000';

const config: ExpoConfig = {
  name: 'Homy',
  slug: 'homy',
  version: '0.1.0',
  orientation: 'portrait',
  // The deep-link scheme the printed QR stickers and the Android widget use:
  // `homy://q/<token>` (spec §3.1, `parseQrPayload`).
  scheme: 'homy',
  userInterfaceStyle: 'light',
  // Paper, so a cold start does not flash white before the first screen paints.
  backgroundColor: '#F7F1DF',
  // No `newArchEnabled`: from SDK 57 the New Architecture is the only
  // architecture, and the flag has been dropped from the config schema.
  assetBundlePatterns: ['**/*'],
  ios: {
    supportsTablet: true,
    // Placeholder: replace with your own reverse-DNS id before building.
    bundleIdentifier: 'dev.homy.app',
  },
  android: {
    // Placeholder: replace with your own package name before building.
    package: 'dev.homy.app',
    adaptiveIcon: { backgroundColor: '#E4ECCB' },
    // The sticker URL form of the same link, so a phone camera pointed at a
    // sticker offers Homy instead of a browser.
    intentFilters: [
      {
        action: 'VIEW',
        autoVerify: false,
        data: [{ scheme: 'homy', host: 'q' }],
        category: ['BROWSABLE', 'DEFAULT'],
      },
    ],
  },
  web: {
    bundler: 'metro',
    output: 'static',
  },
  plugins: [
    'expo-router',
    'expo-status-bar',
    'expo-font',
    'expo-localization',
    'expo-secure-store',
    [
      'expo-camera',
      {
        /**
         * What the operating system asks on Homy's behalf. The default — "Allow
         * Homy to access your camera" — tells somebody nothing about why, and a
         * permission prompt with no reason is the one most often refused.
         */
        cameraPermission:
          'Homy uses the camera to read the QR sticker on a chore. No photo is taken or kept.',
        /**
         * Homy never records anything. `false` removes
         * `NSMicrophoneUsageDescription` from the iOS Info.plist entirely rather
         * than declaring a use that does not exist, and `recordAudioAndroid`
         * keeps `android.permission.RECORD_AUDIO` out of the manifest — both are
         * on by default because `expo-camera` also shoots video, which this app
         * does not. Asking a household app for the microphone is the kind of
         * thing that gets an app deleted.
         */
        microphonePermission: false,
        recordAudioAndroid: false,
      },
    ],
    [
      'expo-notifications',
      {
        /**
         * The accent Android paints the small icon and the notification's
         * heading with. `sage800` rather than the painted `sage700`: the system
         * draws it at small sizes against both light and dark trays, and the
         * deeper sibling is the one that survives that (spec §6).
         *
         * No `icon` is named on purpose. The plugin wants a white-on-transparent
         * PNG for the Android status bar, and there is none yet
         * (`docs/assets-needed.md`); pointing at a coloured app icon would give
         * every notification a grey square. Without one, Android falls back to
         * the app icon's silhouette, which is honest and replaceable in one line.
         */
        color: '#5B7035',
        /**
         * The channel `lib/push.ts` creates on first launch. Naming it here as
         * well means a notification that arrives before the app has ever run
         * still lands on the right channel rather than an unnamed default.
         */
        defaultChannel: 'default',
        /**
         * Homy pushes nothing that has to wake the app in the background: every
         * notification is read by a person and acted on in the foreground
         * (spec §5). Off keeps the background-modes entitlement out of the
         * build entirely.
         */
        enableBackgroundRemoteNotifications: false,
      },
    ],
    [
      'expo-splash-screen',
      {
        backgroundColor: '#F7F1DF',
        resizeMode: 'contain',
        imageWidth: 180,
      },
    ],
  ],
  experiments: {
    typedRoutes: true,
  },
  extra: {
    /**
     * Mirrored into `Constants.expoConfig.extra` so a build that was made
     * without `EXPO_PUBLIC_API_URL` still has somewhere to point (see
     * `src/lib/env.ts`).
     */
    defaultApiUrl: DEFAULT_API_URL,
  },
};

export default config;
