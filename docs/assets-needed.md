# Assets Homy still needs

Every image below is either missing or standing in for something. Nothing here blocks the app from
running; each one is a place where Homy currently falls back to a default, and each is a one-line
change once the art exists.

Sourcing notes — shops, prices and licences — are in
[`research/asset-sources.md`](./research/asset-sources.md). The short version: buy or commission,
describe the look generically (gouache texture, sage and cream, cottage interiors), and never
prompt an AI tool with a studio or character name.

Unless stated otherwise: PNG, sRGB, no embedded colour profile surprises, and no text baked in.

## Blocking nothing, visible everywhere

### 1. App icon

- **Missing entirely.** There is no `apps/mobile/assets/` directory, so builds ship Expo's default
  icon.
- **File:** `apps/mobile/assets/icon.png` — 1024 × 1024, square, **no transparency** (iOS rejects
  it and Android flattens it onto white).
- **Plugs in:** `apps/mobile/app.config.ts` → `icon: './assets/icon.png'`.

### 2. Android adaptive icon foreground

- **Missing.** `app.config.ts` already sets `android.adaptiveIcon.backgroundColor: '#E4ECCB'`; only
  the foreground is absent.
- **File:** `apps/mobile/assets/adaptive-icon.png` — 1024 × 1024, transparent background. Keep the
  artwork inside the central 66 % — Android masks the rest to whatever shape the launcher uses.
- **Plugs in:** `app.config.ts` → `android.adaptiveIcon.foregroundImage`.

### 3. Splash image

- **Missing.** The splash is currently the paper colour `#F7F1DF` and nothing else.
- **File:** `apps/mobile/assets/splash.png` — transparent background. The plugin is configured with
  `imageWidth: 180`, so the image is drawn 180 dp wide: supply at least 540 px wide (3×) and
  preferably 720 px (4×), height to match the artwork.
- **Plugs in:** `app.config.ts` → the `expo-splash-screen` plugin's `image` option, beside the
  `backgroundColor` and `imageWidth` already there.

### 4. Web favicon

- **Missing.** The web export (`expo export --platform web`, and the local preview) has no icon.
- **File:** `apps/mobile/assets/favicon.png` — 48 × 48.
- **Plugs in:** `app.config.ts` → `web.favicon`.

## The three the task ledger asks for by name

### 5. Notification status-bar icon (Android)

- **Missing.** Deliberately not configured: Android draws the small icon as a **silhouette**, so
  pointing the plugin at a coloured app icon turns every notification into a grey square. Without
  it, Android falls back to the app icon's own silhouette — plain, but not wrong.
- **File:** `apps/mobile/assets/notification-icon.png` — 96 × 96, **pure white on transparent**.
  No colour, no gradients, no thin strokes: anything under about 2 dp disappears in the status bar.
- **Plugs in:** `app.config.ts` → the `expo-notifications` plugin's `icon` option, beside the
  `color: '#5B7035'` and `defaultChannel: 'default'` already there.

### 6. Widget preview image

- **Missing.** Android's widget picker falls back to rendering the widget itself, which is honest
  but gives it no showcase.
- **File:** `apps/mobile/assets/widget-preview/quick-log.png`. The widget declares
  `minWidth: '160dp'`, `minHeight: '160dp'` — so the preview should show it at 2 × 2 cells:
  480 × 480 at xxhdpi (3×), 640 × 640 at xxxhdpi (4×). Transparent background so it sits on any
  launcher wallpaper.
- **Plugs in:** `app.config.ts` → the `react-native-android-widget` plugin's widget entry, as
  `previewImage`, beside `name: 'QuickLog'`.

### 7. Quick-action (launcher shortcut) icons

- **Missing.** Four entries — "Scan a sticker" plus three favourite chores — all show the app icon
  in the long-press menu.
- **Files:** `apps/mobile/assets/shortcuts/scan.png` and one per generic chore slot. Android draws
  shortcut icons adaptive-style: 108 dp foreground, so 432 × 432 at 4×, transparent, artwork inside
  the central 66 %.
- **Plugs in:** `app.config.ts` → the `expo-quick-actions` plugin's `androidIcons` option (and
  `iosIcons` if iOS ever happens). Note that the chore entries are published **at runtime** from
  `src/lib/home-screen.ts`, because Android cannot declare shortcuts with a complex intent
  statically — the plugin only carries the icons.

## Painted chore icons — the one that changes behaviour

Chore icons are currently `phosphor-react-native` components: line-art React components, recorded
since the design work as placeholders for painted tiles. Being components rather than images has
consequences in two places where there is no React tree to render into:

- **The printed sticker sheet** carries the QR symbol and the chore name, **no icon**. A standalone
  print document cannot render a React component, and drawing an icon in the on-screen preview but
  not on paper would make the preview lie.
- **The widget tiles** carry name and points on tinted backgrounds, **no icon**. A widget is
  `RemoteViews`; it can draw an image, not a component.

Supplying images closes both at once.

- **What:** one image per icon key — **36 in total**: 24 catalog icons (`dishes`, `cooking-pot`,
  `fridge`, `table`, `trash`, `washing-machine`, `hanger`, `iron`, `broom`, `vacuum`, `mop`,
  `duster`, `window`, `bed`, `toilet`, `shower`, `watering-can`, `recycling`, `lawn`, `pet-bowl`,
  `dog-walk`, `litter-box`, `groceries`, `mailbox`) and 12 generic ones offered for custom chores
  (`sparkle`, `leaf`, `heart`, `star`, `box`, `car`, `baby`, `book`, `wrench`, `lightbulb`,
  `bottle`, `cat`). The list is `ICON_KEYS` in `packages/domain/src/catalog.ts`.
- **Files:** `apps/mobile/assets/chore-icons/<icon-key>.png`, 512 × 512, transparent, one visual
  weight across the whole set. Same palette as the app: sage `#5B7035`, teal `#367274`, terracotta
  `#AF4830`, paper `#F7F1DF`.
- **Plugs in:** the icon component used by the tiles, the sticker document
  (`src/features/stickers/sticker-document.ts`) and the widget view model
  (`src/features/homescreen/widget-view-model.ts`). The sticker document embeds images as data
  URIs, so it wants them small — a 128 × 128 variant per icon would keep a 15-sticker A4 sheet
  reasonable.

**Open owner question, not guessed:** whether the printed sticker should carry an icon at all. The
alternative is to ship as it is — QR plus name, which is legible and prints cleanly in one colour.

## Decorative art already in the app

The mascot and the botanical sprigs are hand-written SVG components, not placeholders for files.
They were never judged at full resolution on a device. If they are to be replaced by painted
artwork, that is a design decision rather than a missing asset, and the shopping list in
[`research/asset-sources.md`](./research/asset-sources.md) covers it.
