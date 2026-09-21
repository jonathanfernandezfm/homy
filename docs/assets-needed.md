# Homy's artwork: what is in, what is missing

The painted set has landed. Everything below says where a delivered asset lives and what still
falls back to a default — each remaining gap is a one-line change once the art exists.

Sourcing notes — shops, prices and licences — are in
[`research/asset-sources.md`](./research/asset-sources.md). The generation prompts that produced
the current set are in [`asset-prompts-chatgpt.md`](./asset-prompts-chatgpt.md); the earlier,
tool-agnostic ones are in [`asset-prompts.md`](./asset-prompts.md). The short version, unchanged:
describe the look generically (gouache texture, sage and cream, cottage interiors) and never prompt
an AI tool with a studio or character name.

Unless stated otherwise: PNG, sRGB, and no text baked in.

## Where the files live

Three stages, and only the last one ships:

| Stage | Path | What it is |
|---|---|---|
| Originals | `assets/originals/` | The 25 untouched downloads. Seven are contact sheets holding several subjects; one came with a fake transparency checkerboard painted in, which the script keys out. |
| Masters | `assets/masters/<category>/` | One subject per file, native resolution, alpha cleaned. |
| App assets | `apps/mobile/assets/` | Generated, app-ready: the exact sizes and paddings each surface wants. |

`python scripts/build-assets.py` regenerates masters and app assets from the originals, deleting
both folders first — so new art goes in `originals/` and gets a row in the script's `SHEETS` or
`SINGLES` table, never straight into `masters/`.

Four masters have no icon key to belong to and are kept for whenever one appears:
`assets/masters/chore-icons/extra/` holds `laundry-basket`, `spray-bottle`, `plant` and
`watering-can-teal`.

## Delivered

- **App icon** — `icon.png` 1024 × 1024, opaque (`app.config.ts` → `icon`).
- **Android adaptive icon** — `adaptive-icon.png` 1024 × 1024, transparent and feathered at the
  edges so it dissolves into `backgroundColor: '#DDE4BF'`, which is the backdrop it was painted
  against. Changing one without the other shows a seam under a circular mask.
- **Splash** — `splash.png`, 720 px wide, transparent, roughly 1.36 : 1. Drawn at
  `imageWidth: 210` on paper `#F7F1DF`.
- **Web favicon** — `favicon.png` 48 × 48 (`web.favicon`).
- **Chore icons** — `chore-icons/<icon-key>.png`, 256 × 256, transparent, for all 36
  `ICON_KEYS`. `ui/icons/registry.ts` maps each key to its painted file (a key may still fall back
  to a Phosphor glyph if the domain ever grows one before its art exists); `IconTile` draws
  painted art larger than a glyph and sets it on a paper plate on the darkest tile tint.
- **Mascots** — `mascots/*.png`, 512 px squares, subject bottom-aligned and filling its longest
  side, so a pose draws `size` × `size`: `tabby-sitting`, `calico-sitting`,
  `both-sitting`, `tabby-sitting-content`, `calico-sitting-content`, `tabby-peeking`,
  `calico-sleeping`. `ui/illustrations/cat.tsx` resolves pose × cat, repeating a file wherever the
  pair does not exist.
- **Botanical sprigs** — `botanicals/*.png`, trimmed, 512 px on the long side, upright stems:
  `sprig`, `eucalyptus`, `lavender`, `fern`, `olive`, `chamomile`.
- **Launcher shortcut icons** — `shortcuts/{scan,chore-1,chore-2,chore-3}.png`, 432 × 432,
  transparent, art inside the central 62 %. The `expo-quick-actions` plugin generates one adaptive
  mipmap per `androidIcons` key over paper `#F7F1DF`, and the items published at runtime name those
  keys (`features/homescreen/shortcut-items.ts`).

## Still needed

### 1. Notification status-bar icon (Android)

- **Missing.** Deliberately not configured: Android draws the small icon as a **silhouette**, so
  pointing the plugin at a coloured app icon turns every notification into a grey square. Without
  it, Android falls back to the app icon's own silhouette — plain, but not wrong.
- **File:** `apps/mobile/assets/notification-icon.png` — 96 × 96, **pure white on transparent**.
  No colour, no gradients, no thin strokes: anything under about 2 dp disappears in the status bar.
- **Plugs in:** `app.config.ts` → the `expo-notifications` plugin's `icon` option, beside the
  `color: '#5B7035'` and `defaultChannel: 'default'` already there.

### 2. Widget preview image

- **Missing.** Android's widget picker falls back to rendering the widget itself, which is honest
  but gives it no showcase.
- **File:** `apps/mobile/assets/widget-preview/quick-log.png`. The widget declares
  `minWidth: '160dp'`, `minHeight: '160dp'` — so the preview should show it at 2 × 2 cells:
  480 × 480 at xxhdpi (3×), 640 × 640 at xxxhdpi (4×). Transparent background so it sits on any
  launcher wallpaper.
- **Plugs in:** `app.config.ts` → the `react-native-android-widget` plugin's widget entry, as
  `previewImage`, beside `name: 'QuickLog'`.

### 3. iOS quick-action icons, if iOS ever happens

iOS renders a quick-action image as a **template** — one flat colour — so a gouache tile cannot
become one. The launcher menu would want its own silhouette set before `iosIcons` is worth
declaring; until then iOS uses its built-in symbols.

### 4. Extra mascot poses (optional)

`ui/illustrations/cat.tsx` repeats a file wherever a pose × cat pair was never painted. The gaps:
`calico-peeking` and `both-peeking` (every peeking screen is the tabby), `tabby-sleeping` (every
empty state is the calico), and a pair with its eyes open (`both-sitting` has them closed, so
Welcome shows the happy pair).

## Still an owner decision

**Whether the printed sticker and the widget tiles should carry a chore icon.** Painted files
remove the technical objection that stood in the way — a print document and a `RemoteViews` widget
can both draw an image where neither could draw a React component — so this is now a taste and
cost question rather than a blocked one. Nothing has changed in either place:

- **The printed sticker sheet** carries the QR symbol and the chore name, **no icon**. Adding one
  means embedding a data URI per sticker in `features/stickers/sticker-document.ts`, which wants a
  small variant (a 128 × 128 per icon would keep a 15-sticker A4 sheet reasonable), and it costs
  colour ink on a sheet that currently prints cleanly in one.
- **The widget tiles** carry name and points on tinted backgrounds, **no icon**. A widget draws
  Android drawables, not bundled JavaScript assets, so the 36 icons would have to be generated into
  `res/drawable` — a config-plugin change, not a view-model one
  (`features/homescreen/widget-view-model.ts`).

Shipping both as they are is a fine answer.
