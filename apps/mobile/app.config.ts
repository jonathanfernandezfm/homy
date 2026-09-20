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
