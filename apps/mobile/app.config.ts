import type { ExpoConfig } from 'expo/config';
import type { WithAndroidWidgetsParams } from 'react-native-android-widget';

/**
 * Hofy's Expo config. Written as TypeScript rather than `app.json` because the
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
 * The launcher shortcut icons, by the name the runtime addresses them with.
 *
 * `expo-quick-actions` turns each key into an Android adaptive mipmap resource
 * of that exact name, and `ShortcutInfo` then resolves the `icon` string on a
 * published item through `Resources.getIdentifier(icon, "drawable"|"mipmap")` —
 * so these keys *are* Android resource names and have to stay lowercase
 * `[a-z0-9_]`. `features/homescreen/shortcut-items.ts` writes the same four
 * strings on the items it publishes, and `test/shortcut-items.test.ts` holds
 * the two lists together the way `test/widget-config.test.ts` does for the
 * widget's name.
 *
 * `backgroundColor` is the paper the art was painted against: the shortcut
 * icons are drawn adaptive-style, exactly like the app icon, so the plugin
 * needs the plate under the transparent foreground.
 */
const shortcutIcons = {
  shortcut_scan: {
    foregroundImage: './assets/shortcuts/scan.png',
    backgroundColor: '#F7F1DF',
  },
  shortcut_chore_1: {
    foregroundImage: './assets/shortcuts/chore-1.png',
    backgroundColor: '#F7F1DF',
  },
  shortcut_chore_2: {
    foregroundImage: './assets/shortcuts/chore-2.png',
    backgroundColor: '#F7F1DF',
  },
  shortcut_chore_3: {
    foregroundImage: './assets/shortcuts/chore-3.png',
    backgroundColor: '#F7F1DF',
  },
};

/**
 * The Android home-screen widget (spec §6, "Widgets & shortcuts").
 *
 * A 2×2 "Quick log" of up to four chores, each tile an `OPEN_URI` click to
 * `hofy://log/<choreId>?source=widget`. Resizable up to 4×2, because a widget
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
      label: 'Hofy — Quick log',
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
  name: 'Hofy',
  slug: 'hofy',
  version: '0.1.0',
  orientation: 'portrait',
  // The deep-link scheme the printed QR stickers and the Android widget use:
  // `hofy://q/<token>` (spec §3.1, `parseQrPayload`).
  scheme: 'hofy',
  userInterfaceStyle: 'light',
  // Opaque and square, which is what iOS requires and what Android flattens a
  // transparent icon onto anyway.
  icon: './assets/icon.png',
  // Paper, so a cold start does not flash white before the first screen paints.
  backgroundColor: '#F7F1DF',
  // No `newArchEnabled`: from SDK 57 the New Architecture is the only
  // architecture, and the flag has been dropped from the config schema.
  assetBundlePatterns: ['**/*'],
  ios: {
    supportsTablet: true,
    // Placeholder: replace with your own reverse-DNS id before building.
    bundleIdentifier: 'dev.hofy.app',
  },
  android: {
    // Placeholder: replace with your own package name before building.
    package: 'dev.hofy.app',
    /**
     * `#DDE4BF` is not a token: it is the backdrop the icon itself was painted
     * on. The foreground is feathered at its edges so it dissolves into exactly
     * that colour, which is what lets the launcher mask the icon to a circle, a
     * squircle or a rounded square without ever cutting a hard edge.
     */
    adaptiveIcon: {
      foregroundImage: './assets/adaptive-icon.png',
      backgroundColor: '#DDE4BF',
    },
    // The sticker URL form of the same link, so a phone camera pointed at a
    // sticker offers Hofy instead of a browser — and the widget/shortcut form
    // beside it, `hofy://log/<choreId>?source=widget`. Two hosts rather than
    // one open filter: `hofy://<anything>` would hand every app on the device a
    // route name, and `+native-intent` would then be the only thing standing
    // between a hostile URL and a screen (`src/lib/native-intent.ts`).
    intentFilters: [
      {
        action: 'VIEW',
        autoVerify: false,
        data: [
          { scheme: 'hofy', host: 'q' },
          { scheme: 'hofy', host: 'log' },
        ],
        category: ['BROWSABLE', 'DEFAULT'],
      },
    ],
  },
  web: {
    bundler: 'metro',
    output: 'static',
    favicon: './assets/favicon.png',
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
         * What the operating system asks on Hofy's behalf. The default — "Allow
         * Hofy to access your camera" — tells somebody nothing about why, and a
         * permission prompt with no reason is the one most often refused.
         */
        cameraPermission:
          'Hofy uses the camera to read the QR sticker on a chore. No photo is taken or kept.',
        /**
         * Hofy never records anything. `false` removes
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
         * Hofy pushes nothing that has to wake the app in the background: every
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
        /**
         * The splash art is two cats among foliage at roughly 1.36 : 1, not a
         * mark: at the 180 dp a logo would want, it drew 133 dp tall and read as
         * a thumbnail floating in paper. 210 dp gives it about 155 dp of height,
         * which is where the two cats become legible while the paper around them
         * still frames the moment rather than merely surrounding it.
         */
        imageWidth: 210,
        image: './assets/splash.png',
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
     * Hofy's four are published at runtime from `lib/home-screen.ts`.
     *
     * `androidIcons` carries the four painted ones (`shortcutIcons` above), and
     * the runtime items name them by key. No `iosIcons`: iOS quick actions take
     * a template image — a single-colour silhouette — and a full-colour gouache
     * tile is the one thing that cannot become one, so iOS keeps its built-in
     * symbols until a flat set exists (`docs/assets-needed.md`).
     */
    ['expo-quick-actions', { androidIcons: shortcutIcons }],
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
