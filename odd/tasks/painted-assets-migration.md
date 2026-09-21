# Painted assets migration

**Objective.** Replace Homy's placeholder artwork (Phosphor chore icons, SVG mascot and sprigs, Expo's
default app icon) with the owner's painted artwork.

**Problem / why.** The owner generated the art (`docs/asset-prompts-chatgpt.md`) and dropped 23 raw
downloads in `assets/`, five of them sheets holding several subjects. The app still draws placeholders
everywhere.

**Scope.** Asset pipeline, chore icon registry + `IconTile`, `CatMascot`, `Sprig`, `app.config.ts`
(icon, adaptive icon, favicon, splash, launcher shortcut icons), `home-screen.ts` shortcut `icon`
plumbing, `docs/assets-needed.md`.

**Out of scope.** `uiIcons` (chrome stays vector by design), notification icon (not generated), widget
preview, icons on the printed sticker (open owner question) and inside the widget (needs drawable
resources), any change to `ICON_KEYS` in `packages/domain`.

**Constraints.** Conventional commits, no AI attribution; nothing committed or pushed by agents — owner
reviews. Artifacts in English. Working tree already carries the uncommitted `ui-polish-audit` work: do
not revert or reformat it.

**TDD.** Not configured for mobile UI work (source: `odd/tasks/ui-polish-audit.md`). Ordinary functional
checks. Runner: `pnpm --filter @homy/mobile test` (vitest).

**Checks.** `pnpm --filter @homy/mobile typecheck`, `pnpm --filter @homy/mobile test`, `pnpm lint`,
`python scripts/build-assets.py`.

## Asset layout

- `assets/originals/` — the 25 untouched downloads, renamed by content (`sheet-*.png` are the sheets).
- `assets/masters/<category>/<name>.png` — one subject per file, native resolution, alpha cleaned.
  `chore-icons/extra/` holds art with no icon key yet: `laundry-basket`, `spray-bottle`, `plant`,
  `watering-can-teal`. `app/icon-tabby.png` is the one-cat fallback icon.
- `apps/mobile/assets/` — generated, app-ready: `icon.png` 1024, `adaptive-icon.png` 1024 (feathered,
  pairs with `backgroundColor: '#DDE4BF'`), `favicon.png` 48, `splash.png` 720 wide,
  `chore-icons/<key>.png` 256 (all 36 keys), `mascots/*.png` 512 square bottom-aligned (7),
  `botanicals/*.png` 512 longest side (6), `shortcuts/{scan,chore-1,chore-2,chore-3}.png` 432.
- `scripts/build-assets.py` regenerates masters and app files from the originals.

## Tasks

- [x] **A1** Review, split, rename and organise the artwork; build script. Evidence: contact sheets
  inspected — 5 sheets split into 33 subjects with no bleed (shower drops, pot steam kept with their
  subject); adaptive icon simulated under circle and squircle masks, seamless against `#DDE4BF`.
- [x] **A2** Chore icons: registry serves painted art for the 27 keys that have it, Phosphor fallback
  for the rest; `IconTile` presents painted art well on every tint. Evidence: `iconFor` now returns
  a tagged `ChoreIcon` (`painted` source | `vector` glyph) from one 36-row table; `IconTile` draws
  painted art at 0.62 of the tile against 0.46 for a glyph, on a `paperRaised` plate on `sage700`;
  typecheck and the 649-test suite pass.
- [x] **A3** `CatMascot` and `Sprig` render the painted PNGs; consumers updated. Evidence: both
  components are `<Image>` only, the SVG drawing code and the colour props are gone; `pose` gained
  `happy`, `cat` gained `tabby|calico|both` resolved through a total pose × cat table; all 11 mascot
  call sites and the 5 `berry` sprig call sites updated; typecheck passes.
- [x] **A4** `app.config.ts`: icon, adaptive icon, favicon, splash, launcher shortcut icons (+ `icon`
  on runtime shortcut items). Evidence: plugin option shape read from
  `node_modules/expo-quick-actions` (`plugin/build/options.json`, `withAndroidAppIcon.js`) and the
  native `Resources.getIdentifier` lookup in `ExpoQuickActionsModule.kt`; four new tests in
  `test/shortcut-items.test.ts` hold the runtime icon names to the `androidIcons` keys.
- [x] **A5** `docs/assets-needed.md` reflects what is delivered and what is still missing. Evidence:
  rewritten as "what is in / what is missing" with the three-stage pipeline, the nine keys, the two
  ungenerated files and the sticker/widget owner question; the stale sentence in
  `docs/building-mobile.md` and the README link line corrected.
- [x] **A6** Verification. Evidence: `pnpm --filter @homy/mobile typecheck` clean,
  `pnpm --filter @homy/mobile test` 42 files / 649 tests passing, `pnpm lint` exit 0 (one
  pre-existing Biome config-migration notice). Visual: Expo web at 412 px, `/_design` loads 60
  images with none broken — icon registry (27 painted, 9 vector), list rows, quick-log tiles, task
  cards, all mascot poses and cats, six botanicals — and `/welcome` shows the pair. Not checked on
  a device: app icon, adaptive icon, splash and launcher shortcuts only exist in a native build.

- [x] **A7** The nine missing chore icons (owner's second batch, `assets/new/`). Evidence: two
  sheets moved to `assets/originals/` (`sheet-chores-laundry-floors`, `sheet-chores-errands`); the
  errands sheet arrived opaque with a painted-in transparency checkerboard, keyed out by
  `remove_checkerboard` (neutral + light + connected to the border; artwork chroma is ≥ 40 against
  the checkerboard's ≤ 6) and inspected over magenta and dark green with no halo or bitten creams;
  sheet splitting now shrinks its dilation until tightly packed subjects separate; all nine
  registry rows point at painted files, the unused Phosphor imports and `vector()` helper removed.

## Decisions

- **Registry shape.** `iconFor` returns a tagged union rather than a component, because `IconTile`
  has to *know* which kind it got: a painting cannot be tinted and wants a different share of the
  square. A `paintedIcon(source)` component would have hidden exactly the fact the one reader needs.
- **Painted tiles on the dark tint.** Full-colour gouache directly on `sage700` loses its own greens
  and muddies its shadows, and dimming or recolouring it is not available. So painted art on that
  one tint sits on a small `paperRaised` plate (`radius.md`, `spacing.xs` of padding) and the tint
  rings it — the grid keeps its dark accent and its rhythm. The four light tints are unchanged.
  Vector tiles keep the existing duotone flip untouched; props, selection, pressed and
  accessibility behaviour are all unchanged.
- **Mascot API.** `pose` × `cat` is a total table with repeated cells rather than a union that makes
  gaps unrepresentable: `pose` is passed dynamically in four places (`EmptyState`, `Placeholder`,
  `AuthFormView`, the connection screen), and a discriminated union would have forced every one of
  those to carry a matched pair. The repetitions are the record of what art is missing.
- **Cat per consumer.** Welcome → `sitting`/`both` (the one screen whose job is to introduce Homy;
  nothing there hangs over an edge, so `peeking` had nothing to lean on). Sign-up → `sitting`/
  `calico`, sign-in → `peeking`/`tabby`. Onboarding start and join → `peeking` (tabby-only art).
  Notification primer → `sitting`/`calico`. Success sheet → `happy`/tabby, matching the tabby that
  peeks in while the log is pending. Connection screen → `calico` in both states. Empty states keep
  `sleeping`, which only the calico has.
- **Sprig kinds and weight.** `berry` had no painted equivalent; its five call sites now use
  `chamomile`, the only kind with a warm flower accent. Painted stems carry real darks, so `Screen`
  dropped from 0.28 to 0.22 opacity and `EmptyState` from 0.5 to 0.34.
- **Quick-actions option shape.** Verified against `expo-quick-actions@6.0.2`, not assumed:
  `androidIcons` is a record whose *key becomes the Android mipmap name* and whose value may be a
  string or `{ foregroundImage, backgroundColor }` (`plugin/build/options.json`,
  `withAndroidAppIcon.js`). The published item's `icon` is resolved natively with
  `Resources.getIdentifier(icon, "drawable"|"mipmap")` (`ExpoQuickActionsModule.kt`), which is why
  the names are `shortcut_scan` / `shortcut_chore_{1,2,3}` and why a test pins them to the config.
  No `iosIcons`: iOS renders a quick-action image as a one-colour template, which a gouache tile
  cannot be.
- **Chore-icon slot order.** A chore dropped for an unsafe id must not take its picture with it, so
  the icon is chosen by the slot the item lands in, not by the chore's index in the input.

## Still missing from the artwork (owner to generate)

All 36 chore icon keys are painted (A7). Not generated: `notification-icon.png`,
`widget-preview/quick-log.png`.

Found while wiring the consumers, all currently resolved to the nearest existing file:

- `mascots/both-sitting-open.png` — the pair with eyes open. The only painted pair
  (`both-sitting`) has its eyes closed, so `sitting` + `both` (Welcome) shows the happy pair.
- `mascots/calico-peeking.png` and `mascots/both-peeking.png` — `peeking` is tabby-only, so the
  onboarding run (start, join) and sign-in are all the same cat.
- `mascots/tabby-sleeping.png` — `sleeping` is calico-only, so every empty state and the waiting
  connection screen show the calico.
- A flat, single-colour silhouette set for the four launcher shortcuts, if iOS is ever built: iOS
  quick-action icons are template images and cannot use the painted tiles.

## Progress

- 2026-09-21 A1 done. Next: A2–A5 by one writer, then A6.
- 2026-09-21 A2–A5 done by one writer. Checks: typecheck clean, 42 test files / 649 tests passing,
  `pnpm lint` exit 0.
- 2026-09-21 A6 done on web. Next: owner generates the missing art; a native build to see the icon,
  splash and shortcuts.
- 2026-09-21 Independent verifier: one confirmed defect fixed — `publishShortcuts` sent the Android
  mipmap name to iOS, which would draw an empty icon well; `icon` is now Android-only. Re-ran
  typecheck, tests and lint: clean. Mascots cut from 768 to 512 px (largest use is 168 dp). Noted, not changed: labelled mascots may be announced twice on web (only `/_design` labels
  one). Native review not started: it needs the owner's selection of intended untracked files, and
  the tree still mixes this change with the uncommitted `ui-polish-audit` work.
