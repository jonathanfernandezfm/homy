# ui-polish-audit

**Objective.** Walk every screen of the Hofy mobile app (Expo web preview, seeded Casa Demo) at 360 / 390 / 412 / 768 / 1280 px, find visual and layout defects, and fix them so every screen fits its viewport cleanly.

**Problem / why.** The owner reported grids that show three columns and a blank fourth because a tile misses by a few pixels, and asked for a top-to-bottom visual pass. The audit (2026-09-20) confirmed that class of defect plus others listed below.

**Scope.** `apps/mobile` UI only (`app/**`, `src/ui/**`, `src/design/**`, feature view code, i18n copy only when a layout fix needs it). No API, domain, schema or behaviour changes. Keep the existing cozy paper / sage / Playfair + Nunito design language — this is refinement, not a redesign.

**Constraints.** Same code renders on Android: no web-only CSS unless guarded (`Platform.OS === "web"`). Accessibility roles/labels and existing `testID`s stay. Generated artifacts in English. Conventional commits, no AI attribution, nothing pushed.

**TDD.** No TDD mode is configured for mobile UI work (ledger names strict TDD only for `packages/domain` and API tasks). Resolved: ordinary functional checks. Runner: `pnpm --filter @hofy/mobile test` (vitest). Pure layout helpers that get extracted (e.g. column math) get unit tests.

**Audit tooling (outside the repo).** `%LOCALAPPDATA%\Temp\hofy-audit\audit.mjs <w> <h>` (static routes: screenshots + wrap/overflow/clipping heuristics → `shots/<w>/report.json`) and `flows.mjs <w> <h>` (dynamic routes + onboarding). Needs: `docker compose up -d db`, seeded DB (`SEED_PASSWORD=hofy-demo-pass-2026`), API on 3000 with `TRUSTED_ORIGINS=http://localhost:8099`, Metro web on 8099.

## Findings → tasks

- [x] **U1 Fluid tile grids (the reported bug).** Fixed-width tiles in `flexWrap` rows leave a dead column: Home quick log 3×88 px with 92 px slack at 412 (40 at 360, 70 at 390); Sticker sheet + onboarding pick-chores 3×84 with 52/82 px slack at 360/390; chore-editor icon grid 5×56 with 46 px slack at 390 and a 1-item orphan row; profile colour swatches 5+1 orphan at 360; `_design` swatch/icon grids. Fix: one shared grid primitive that measures its width, picks the column count from a minimum tile width and stretches tiles to fill the row exactly (slack ≤ 1 px at every width), last row left-aligned on the same column tracks.
- [x] **U2 Quick-log tile alignment.** Points value sits left-aligned under a centred label and rows are ragged (labels wrap to 1 or 2 lines, points float at different heights). Centre the points, reserve two label lines so every tile in a row has the same height.
- [x] **U3 Activity card phantom space.** Every feed card has ~60 px of empty space under the kudos row (a wrapped, empty/invisible second row in `activity-entry-*-kudos`). Remove the dead row; kudos row must be one tight line.
- [x] **U4 Chores list row.** "Show on Home" badge + points stack squeeze the text column: "Wash the dis…" at 412, "Wash …" / "Due …" at 360. Title and schedule must get the width; favourite state becomes a compact marker that does not steal a column.
- [x] **U5 Stats.** (a) "Over time" x-axis labels clipped at both edges (": Aug", "20 S"). (b) "Most done" split bars run past the card's right padding and are clipped by the card edge. (c) Period chips wrap to 3+1 at 360 — make them an equal-width segmented row. (d) Balance gauge card is ~500 px tall with an empty interior — tighten.
- [x] **U6 Wide viewports.** No max content width: at 768/1280 cards, tab bar and grids stretch edge to edge. Constrain screen content and the tab bar to a centred column (~560 px) on wide viewports.
- [x] **U7 Back/close affordance consistency.** Stack screens use a centred "← Back"; sign-in/sign-up use a left-aligned one with a different inset; Points uses a text "Back" on the right of the heading. One pattern: left-aligned, content-inset, ≥44 px target, everywhere.
- [x] **U8 Button rows.** "Add a chore / Sticker sheet", "Copy code / Share it" leave 60–80 px of slack on the right — make paired actions equal-width and fill the row.
- [x] **U9 Console/runtime.** `React does not recognize the \`tra…\` prop on a DOM element` fires on Sticker sheet and chore QR (dev overlay covers the UI). Find and fix the leaking prop.
- [x] **U10 Small polish.** Nudges "This device": a notice nested inside a card (double container) — drop the outer card. Welcome: copy block floats at the top with a large dead zone — balance vertically. Home "Manage" link baseline vs. heading rule.
- [x] **U11 Re-audit.** Re-run both scripts at all five widths; every wrap grid reports slack ≤ 1 px on full rows, no clipped titles, no new overflow; view the screenshots.
- [x] **R1 Sticker print preview (found in re-audit).** Chore names under each preview QR are clipped through the cell bottom on two-line names (en + es).
- [x] **R2 Quick-log caption (found in re-audit).** One-line names float centred in the two-line caption box; top-align under the icon. Share the min column width with the choice grids (4 columns at 412, 3 at 360/390).
- [x] **R3 Home "Pass the turn" (found in Spanish pass).** The text link floats between two cards; attach it to its task card.
- [x] **V1–V4 Verifier correction (independent verifier, native-only defects).** V1 section-header action slot pinned to 28 px clips the 48 px button's Android touch bounds ("Manage", "Pick all", "Clear"); V2 fixed-height tile caption slices text under OS font scaling → `minHeight`; V3 kudos opener visible label "Say thanks" not contained in its accessible name; V4 BackLink negative margin leaves the parent's bounds.

## Checks
`pnpm --filter @hofy/mobile test`, `pnpm typecheck`, `pnpm lint`, plus the visual re-audit (U11).

## Progress
- 2026-09-20 — audit complete (5 widths, 21 static routes, dynamic routes, onboarding as a new account).
- 2026-09-20 — U1–U10 implemented by one writer. Writer-observed: mobile tests 643 passed (14 new in `test/layout.test.ts`), `pnpm typecheck` clean, `pnpm lint` clean apart from the known Biome info.
- 2026-09-20 — parent re-audit (fresh Metro, 360/390/412/768/1280, English as luis): every tile grid fills its row (right slack 0 px), no clipped titles on /chores, x-axis labels unclipped, split bars inside the card, 560 px centred column on wide viewports, no hydration or unknown-prop console errors; the only console entry left is a pre-existing 404 on /welcome. Spanish pass as ana at 360/412: one clipped label → R1; R2/R3 found by eye.
- Environment gotchas: web renders with SSR + hydration — a hydration mismatch makes Expo CLI crash while symbolicating (`UnableToResolveError ./_expo/static/js/web/index-d41d8…`); the Metro watcher goes stale on this machine, so restart it before visual checks; `/log/<id>` without `?source=widget` shows the "out of date" screen by design.

- 2026-09-20 — R1–R3 done (sticker type size now lives in `stickerParts()` and both renderers read it; quick-log and choice grids share `CHORE_COLUMN_MIN_WIDTH`: 4 columns at 412, 3 at 360/390; pass-the-turn row tucked to its card). Spanish + English re-shoots clean.
- 2026-09-20 — native review: `gentle-ai review status` stops at `collect / intended_untracked_selection_required` (5 untracked files), so no review transaction was started. `gentle-ai review assess` with the untracked files declared → **high** (`hot_path`: `features/auth/auth-form-view.tsx`; 44 paths, 1454 lines) → independent read-only verifier (full-size model): **pass-with-followups** — behaviour, testIDs/roles/labels, hydration, cross-platform styles, `gridTracks()` and i18n all confirmed; four native-only findings → V1–V4, fixed in one bounded correction (section header restructured so the action slot contains its 48 px button; caption boxes use `minHeight`; kudos opener's accessible name is its visible words; `Button` gained `flush`, `BackLink` dropped the negative margin).
- 2026-09-20 — parent: section-header rule hides itself below 32 px (it was a 12 px stub beside "Pick all / Clear" at 360). Final parent run: mobile **645 passed**, `pnpm typecheck` clean, `pnpm lint` clean apart from the known Biome info; final 360 px shots of `/`, `/stickers`, `/stats`, `/activity`: no clipping, no console errors.
- Verifier note, pre-existing and NOT fixed here: `stats-view.tsx` and `stickers-view.tsx` read `useWindowDimensions()` during the first render (SSR/client divergence risk on web).
- Left in the dev database: throwaway `audit-*@hofy.test` accounts with their own "Audit House" households (created by `flows.mjs`); a reseed with `--reset --allow-existing-users` is unaffected.
- Not committed, nothing pushed. `.env.example` is still the owner's own unstaged change.

## Next step
Owner: look at the app, then commit (suggested: `feat(mobile): fluid tile grids, centred wide layout and a visual polish pass`). On a real Android device, confirm V1/V4 touch targets and V2 at the largest OS font size — the web preview cannot show those. Optional follow-up: make `stats-view`/`stickers-view` width reads hydration-safe.
