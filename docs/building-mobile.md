# Building the Homy app

The API is a container you run. The app is an Android build you make yourself and install on your
own phones. This page covers both the build and the things that only work on a real device.

Everything here was checked against the repository. Where something has never been run on a device,
it says so.

## What you need

- Node.js 22 and pnpm 10 (`corepack enable`).
- An [Expo account](https://expo.dev). Free, and needed for two separate things: cloud builds, and
  push notifications.
- The EAS CLI: `npm install -g eas-cli`, or `pnpm dlx eas-cli@latest` for a one-off.
- A running Homy API the phone can reach ([`self-hosting.md`](./self-hosting.md)).

You do **not** need Android Studio or a macOS machine for a cloud build. You do need them for a
local one.

iOS is out of scope for this release: there is no Apple build here, sideloading one needs a paid
Apple Developer account, and the home-screen widget is Android-only.

**An iPhone gets the browser build instead**, and it is a real answer rather than a consolation:
every screen renders, Safari's "Add to Home Screen" gives it its own icon and a standalone window,
and it is deployed as its own container (`apps/mobile/Dockerfile.web`). Opened from the Home Screen
on iOS 16.4 or later, it gets notifications too, through standard Web Push once the API has its
VAPID keys ([`coolify.md` § 5](./coolify.md#notifications-on-an-iphone)). What it does not have is
camera scanning inside the app, and the widget and launcher shortcuts — the full list,
with the file that decides each one, is
[in the Coolify guide](./coolify.md#6-what-does-not-work-in-a-browser). Deploying it:
[`coolify.md`](./coolify.md), or
[`self-hosting.md`](./self-hosting.md#the-web-build-and-web_app_url) for the bare `docker build`.

## Point the app at your server

The app reads `EXPO_PUBLIC_API_URL`. Metro inlines it **at build time** — it is not read from the
environment when the app runs, so an installed build points where it pointed when it was built.

Without it the app falls back to `http://localhost:3000`, which on a phone means the phone itself.
That is why every build profile in `apps/mobile/eas.json` sets it explicitly.

Rules of thumb for the value:

| Where the app runs | What to use |
|---|---|
| Android emulator on the machine running the API | `http://10.0.2.2:3000` (the emulator's route to the host) |
| A real phone on the same Wi-Fi | `http://192.168.x.y:3000`, the server's LAN address. Set `API_BIND=0.0.0.0` on the server so the port is not loopback-only. |
| A phone anywhere | `https://homy.example.org`, your reverse-proxied domain |

Whatever you choose must also be the API's `PUBLIC_URL`, or sign-in cookies and QR stickers will
disagree with it.

## Build profiles

`apps/mobile/eas.json` defines three:

| Profile | What it is | Needs |
|---|---|---|
| `development` | Debug APK with the Expo dev client attached, so you can reload JavaScript over the network. | `expo-dev-client`, which is **not** a dependency of this repo yet — run `pnpm --filter @homy/mobile exec expo install expo-dev-client` first. |
| `preview` | Release APK, internal distribution. Installs and runs on its own. | Nothing extra. **This is the profile to use for the device checklist below.** |
| `production` | Release Android App Bundle, version code auto-incremented. | A Play Console, if you ever publish. |

Each profile also names its EAS **environment** (`development`, `preview`, `production`), which is
where server-side variables come from.

### How variables actually reach a build

This is the part that quietly wastes an afternoon, so it is worth stating exactly.

A cloud build does **not** see your shell. EAS CLI assembles the build's environment as the
variables stored on EAS for the profile's environment, **overlaid by the profile's own `env` block
in `eas.json`** — and nothing else. Exporting a variable in your terminal has no effect on it. Only
a `--local` build merges your `process.env` on top, so shell variables work there and nowhere else.

Three consequences:

1. **`eas.json` wins over EAS server variables.** `EXPO_PUBLIC_API_URL` is set in every profile's
   `env`, so `eas env:create EXPO_PUBLIC_API_URL …` would be silently ignored. Either edit
   `eas.json` — the normal path, since the URL is not a secret — or delete the key from the profile
   first and manage it on the server.
2. **`EAS_PROJECT_ID` and `EXPO_OWNER` are *not* in any `env` block**, so server variables do reach
   them. That is the right home for the project id.
3. The production profile's URL is `https://homy.change-me.example` on purpose. It cannot resolve,
   so a build you forgot to configure fails loudly instead of shipping a phone that points nowhere
   useful.

```sh
cd apps/mobile
eas login
eas init                       # creates the project and prints its id

# Store the project id on EAS, once per environment that needs it.
# (Check `eas env --help`: older CLI versions spell this `eas env:set`.)
eas env:create --name EAS_PROJECT_ID --value <the id eas init printed> \
  --environment preview --environment production --visibility plain --non-interactive

# Edit the API URL in eas.json, then build.
eas build --platform android --profile preview
```

Useful neighbours: `eas env:list preview` shows what the servers hold, and
`eas env:pull preview` writes them into a local `.env.local` so you can see what a build would get.

For a **local** build the shell does apply, and no EAS environment is involved:

```sh
EXPO_PUBLIC_API_URL=http://192.168.1.10:3000 \
EAS_PROJECT_ID=<the id> \
  eas build --platform android --profile preview --local
```

`EAS_PROJECT_ID` and `EXPO_OWNER` are read by `app.config.ts` and mirrored into
`extra.eas.projectId` / `owner`. **No real id is committed to this repository**; unset, the key is
omitted entirely rather than carrying an empty string. There is no fallback to some other variable
name — Expo documents no standard one for a dynamic config, so inventing one would be guessing.

Check what a build will actually see before you spend twenty minutes on it:

```sh
pnpm --filter @homy/mobile exec expo config --type public
```

That reads your shell, so it tells you what a `--local` build sees. For a cloud build, compare it
against `eas env:list` and the profile's `env` block.

**None of the `eas` commands on this page has been run against this repository.** Building requires
an Expo account, which this machine does not have. They are written from the EAS CLI's own
documentation and source; treat the first build as the test.

## Push notifications

Push goes through Expo's push service. It is the one third-party service Homy requires, and it
requires an Expo project.

1. `eas init` in `apps/mobile`, once, to create the project.
2. Make `EAS_PROJECT_ID` reach the build — `eas env:create` for a cloud build, the shell for a
   `--local` one, as above. Without it `Constants.expoConfig.extra.eas.projectId` is absent,
   `getExpoPushTokenAsync` has nothing to ask for, and `fetchPushToken` answers `null` — the app
   keeps working, it just never registers a device. That is deliberate: it is honest rather than a
   retry loop. It is also silent, so check `expo config --type public` rather than assuming.
3. Upload your Firebase Cloud Messaging service-account key to Expo (`eas credentials`) so Expo can
   deliver to Android. Expo's dashboard walks this.
4. Set `EXPO_ACCESS_TOKEN` on the **API** (create one in Expo's dashboard, under your account's
   access tokens). **This is the switch that turns delivery on**, not an extra for unusual
   accounts: without it the API composes every notification and writes it to its own log as a
   `[push] …` line, and nothing reaches a phone. The API says which mode it is in with one line at
   boot — `Push sender: expo …` or `Push sender: console …`. See
   [`self-hosting.md`](./self-hosting.md#push-notifications).

Both halves are needed: the project id decides whether the **app** ever registers a device, the
access token decides whether the **API** ever delivers to one. Either missing and the result is the
same silence.

All of the above is the **Android app's** path. The deployed web build — the iPhone version — does
not use Expo for push at all: `expo-notifications` is deliberately absent from the web bundle, and
the browser subscribes through standard Web Push with the API's VAPID keys instead
([`self-hosting.md`](./self-hosting.md#web-push-for-the-web-build)). On an iPhone that needs iOS
16.4+ and Homy opened from the Home Screen. The development preview (`expo start --web`) gets
neither: it never registers the service worker that Web Push arrives at.

The primer screen during onboarding only records an intention. The operating system permission is
asked for later, on the first launch after the primer was accepted, or from
Settings → Notifications inside the app.

## The widget and the quick actions

The Android home-screen widget (`react-native-android-widget`) and the app-icon long-press menu
(`expo-quick-actions`) are native. **Neither works in Expo Go** — `react-native-android-widget`
says so itself. You need a `development` or `preview` build.

- The widget is "Homy — Quick log": a 2×2 tile grid (resizable to 4×2) of up to four chores,
  favourites first. It draws from a snapshot the app writes; it holds chore ids, translated names
  and points labels, and **no token, cookie or push token**. Signed out, it shows "Open Homy to
  pick your chores."
- The long-press menu carries "Scan a sticker" plus the top three favourites, published at runtime.
  Android cannot declare shortcuts statically, so they appear only after the app has run once.
- The menu's four icons are painted (`assets/shortcuts/`) and generated as adaptive mipmaps by the
  `expo-quick-actions` plugin. The widget still has no preview image, so Android renders the widget
  itself in the picker. See [`assets-needed.md`](./assets-needed.md).

## Deep links

The app owns the `homy://` scheme and answers exactly two shapes. Everything else lands on Home.

| Link | Where it comes from | What it does |
|---|---|---|
| `homy://q/<token>` | A printed QR sticker | Logs that chore, attributed `qr` |
| `https://<your PUBLIC_URL>/q/<token>` | The same sticker, read by a plain camera app | Opens a landing page that bounces into the app |
| `homy://log/<choreId>?source=widget` | A widget tile or a launcher shortcut | Logs that chore, attributed `widget` |

The `?source=widget` part is required on the second shape — without it the link is treated as
stale and lands on Home. Both shapes go through one pure resolver (`src/lib/native-intent.ts`)
that can only produce paths this build already owns.

The Android manifest declares two hosts (`homy://q` and `homy://log`), never an open
`homy://<anything>`.

## Web preview, for development

The fastest way to see a change is the browser. It is not a substitute for a device — no camera, no
push, no widget — but every screen renders, and printing the sticker sheet only works here.

This is the *development* server, with hot reload and no container. The deployable web build is a
different thing built from the same source: `apps/mobile/Dockerfile.web`, described in
[`coolify.md`](./coolify.md#3-the-web-app).

```sh
# terminal 1: the development database and API
docker compose up -d db
DATABASE_URL=postgres://homy:homy@localhost:54329/homy \
BETTER_AUTH_SECRET=<32+ characters> \
PUBLIC_URL=http://localhost:3000 \
TRUSTED_ORIGINS=http://localhost:8099 \
  pnpm dev:api

# terminal 2: the app in a browser
pnpm --filter @homy/mobile exec expo start --web --port 8099
```

`TRUSTED_ORIGINS=http://localhost:8099` is not optional: without it the preview's sign-in fails
with "Homy cannot reach your home server", which is a CORS refusal wearing a friendly coat.

There is a component gallery at `/_design`.

Two Windows-specific annoyances, both known:

- Metro exhausts file handles (`EMFILE` on its own cache). Delete `%LOCALAPPDATA%\Temp\metro-cache`
  and restart with `--clear`.
- The typed route table (`.expo/types/router.d.ts`) is generated and git-ignored, and
  `expo export` does **not** regenerate it. After adding a route, start the dev server once and
  load a page, or `pnpm typecheck` fails on the new path.

## Device verification checklist

None of this has been run on a real Android device — this repository was built on Windows with no
Android SDK and no macOS. The list below is what a first real install has to walk. Use a `preview`
build.

1. `eas build -p android --profile preview`, install the APK, open Homy once and sign in, so the
   widget snapshot is written.
2. Long-press the launcher icon → four entries: **Scan a sticker**, then the three favourites with
   their points as subtitles. Tap the scanner → camera screen. Tap a chore → success sheet, points
   added once, Undo offered. Kill the app first and repeat, to exercise the cold-start path.
3. Add the widget from the launcher's widget picker ("Homy — Quick log"): it should draw the
   household name and four tinted tiles. Resize it wide (4×2) and confirm it redraws.
4. Tap a tile → the app opens straight on the success moment, points move, and the feed entry says
   **"From the widget"**. Tap the same tile twice within a minute → one log.
5. Change a favourite in the app (star or unstar a chore, rename one) → the widget's tiles follow
   **without** reopening it.
6. Sign out → the widget must fall back to "Open Homy to pick your chores." and the long-press menu
   must lose its chore entries. This is the privacy check: somebody else picking up the phone must
   not see the household's chores.
7. Sign out, then tap a widget tile → sign-in screen → sign in → **exactly one** log, and a single
   feed entry. Repeat but wait ten minutes before signing in: the tile must be dropped, not logged.
8. Reboot the phone and tap a tile before opening the app, so the headless task renders from cold.
9. Tap a tile for a chore that has since been archived, or while signed in as somebody who has left
   that household → a kind refusal, no log.
10. TalkBack over the widget: each tile should read "\<chore name\>, \<n\> pts".

## What has never been verified on a device

Honest list, carried forward from the tasks that built these features:

- Real push delivery, the OS permission dialog, Expo token issuance and rotation, and a
  notification tap. The permission state machine and the payload resolver are unit-tested only.
- Web Push on the web build: no notification has been seen to arrive in a browser or on an iPhone
  home-screen app, and no tap has been followed from one. Unit-tested on both sides only.
- The widget, the launcher shortcuts and the headless rendering task. Unit-tested and confirmed
  present in the generated manifest (`expo config --type introspect`); never drawn by Android.
- Real camera scanning, the camera permission dialog, and OS deep-link dispatch. Only a table of
  hostile URLs has been tested, in unit tests.
- Printing the sticker sheet. There is no React Native print API; the app says so and points at a
  browser. The printed millimetres are declared by the generated document, and no printer was
  involved.
- Native rendering of `react-native-svg` — the QR symbols and every chart — verified in a browser
  only.
- Haptics, `SecureStore` cookie persistence and replay, reduce-motion, splash timing, Android
  hardware back, native keyboard avoidance, the native clipboard, and `Linking.openSettings()`.
- Whether `authClient.signOut()` clears the stored cookie when the server call fails on native.
- The Spanish copy on screen. It is type-checked against the English key space and was read in the
  browser, but the device locale decides the language.
- `react-native-web` warns that `shadow*` props are deprecated. Moving to `boxShadow` affects
  Android `elevation`; untested, left as is.
