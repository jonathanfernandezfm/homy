import type { ExpoConfig } from 'expo/config';
import type { WithAndroidWidgetsParams } from 'react-native-android-widget';

/**
 * Homy's Expo config. Written as TypeScript rather than `app.json` because the
 * bundle identifiers are placeholders a self-hoster is expected to replace, and
 * a commented file is the only place to say so.
 */

/** Where the app looks for the API when nothing is configured (spec §7). */
const DEFAULT_API_URL = 'http://localhost:3000';

/**
 * The EAS project this build belongs to, read from the environment so no real
 * id is committed. `expo-notifications` needs it — `getExpoPushTokenAsync`
 * asks Expo's push service which project a token belongs to, and a bare
 * self-hosted build that has never been registered with EAS simply has none
 * (`src/lib/push.ts` answers `null` there rather than retrying).
 *
 *   eas init            # writes the id into your own EAS account
 *   EAS_PROJECT_ID=…    # then pass it to every build (see eas.json)
 *
 * Left unset, `extra.eas` is omitted entirely rather than carrying an empty
 * string: `push.ts` treats "no id" and "empty id" the same, and an absent key
 * is the honest description of a build with no Expo project behind it.
 */
const easProjectId = process.env.EAS_PROJECT_ID;

/**
 * The EAS account (or organisation) that owns the project. EAS requires it
 * whenever the signed-in account is not the owner; it is a name, not a secret,
 * but it is somebody's name, so it is read from the environment too.
 */
const easOwner = process.env.EXPO_OWNER;

/**
 * The Android home-screen widget (spec §6, "Widgets & shortcuts").
 *
 * A 2×2 "Quick log" of up to four chores, each tile an `OPEN_URI` click to
 * `homy://log/<choreId>?source=widget`. Resizable up to 4×2, because a widget
 * that holds four tiles reads better wide than tall on most launchers.
 *
 * No `previewImage`: the widget picker wants a PNG of the widget, and there is
 * none yet (`docs/assets-needed.md`). Without one Android falls back to
 * rendering the widget itself, which is honest and replaceable in one line.
 *
 * `updatePeriodMillis` is left out on purpose. Android's minimum is thirty
 * minutes and it wakes the device to honour it; nothing here changes on a clock,
 * so the app redraws the widget itself whenever the chore list moves
 * (`lib/home-screen.ts`), which is both cheaper and more immediate.
 */
const widgets: WithAndroidWidgetsParams = {
  widgets: [
    {
      /**
       * Must equal `QUICK_LOG_WIDGET_NAME` in
       * `src/features/homescreen/widget-name.ts`, which is what the running app
       * addresses the widget by. Written out rather than imported because Expo
       * loads this file on its own, without a module resolver for the app's own
       * source — `test/widget-config.test.ts` holds the two together.
       */
      name: 'QuickLog',
      label: 'Homy — Quick log',
      description: 'Log a chore straight from the home screen.',
      minWidth: '160dp',
      minHeight: '160dp',
      targetCellWidth: 2,
      targetCellHeight: 2,
      maxResizeWidth: '320dp',
      maxResizeHeight: '160dp',
      resizeMode: 'horizontal|vertical',
    },
  ],
};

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
    // sticker offers Homy instead of a browser — and the widget/shortcut form
    // beside it, `homy://log/<choreId>?source=widget`. Two hosts rather than
    // one open filter: `homy://<anything>` would hand every app on the device a
    // route name, and `+native-intent` would then be the only thing standing
    // between a hostile URL and a screen (`src/lib/native-intent.ts`).
    intentFilters: [
      {
        action: 'VIEW',
        autoVerify: false,
        data: [
          { scheme: 'homy', host: 'q' },
          { scheme: 'homy', host: 'log' },
        ],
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
    // Declares the `AppWidgetProvider`, its `appwidget-provider` XML and the
    // headless-task service in the generated AndroidManifest. Everything the
    // widget draws is JavaScript (`src/features/homescreen/`).
    ['react-native-android-widget', widgets],
    /**
     * The long-press menu on the app icon. The plugin itself only carries
     * icons and *static iOS* actions: Android shortcuts cannot be declared
     * statically at all, because they do not support a complex intent, so
     * Homy's four are published at runtime from `lib/home-screen.ts`.
     *
     * No `androidIcons`/`iosIcons` are named for the same reason the
     * notification icon above is not: they want image assets that do not exist
     * yet (`docs/assets-needed.md`). Without them the launcher uses the app
     * icon, which is plain but not wrong.
     */
    'expo-quick-actions',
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
    ...(easProjectId !== undefined && easProjectId.length > 0
      ? { eas: { projectId: easProjectId } }
      : {}),
  },
  ...(easOwner !== undefined && easOwner.length > 0 ? { owner: easOwner } : {}),
};

export default config;
