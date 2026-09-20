# ODD Feature: homy-mvp

Locator: `odd/tasks/homy-mvp.md` · Engram mirror topic: `odd/homy-mvp/tasks` · Spec: `docs/superpowers/specs/2026-09-19-homy-mvp-design.md`

## Objective

Build the Homy MVP: a cozy, self-hostable household-chore tracker (Expo mobile app + Hono/tRPC/Postgres API)
with one-tap logging, QR stickers, recurring/rotating chores, points + passes, stats, and push notifications.

## Problem / Why

Chores at home are unevenly distributed and invisible. Tracking must be effortless (one tap / one scan) and
the result must make fairness visible and nudge kindly. Built for the owner's family first, public product later.

## Scope

Everything in spec §1 "MVP scope". Out of scope: spec §1 "Out of MVP" list (goes to `docs/roadmap.md`).

## Constraints

- Empty repo on Windows 11, Node 22, pnpm 10, Docker available, **no Android SDK / no macOS** → native builds
  cannot be verified locally; mobile is verified through Expo web + typecheck + web export.
- Artifacts in English. Conventional commits, no AI attribution. One writer at a time.
- Architecture: hexagonal API, pure domain package, container/presentational + atomic design on mobile.
- ~400 changed lines per task is an advisory planning heuristic only, never a cap or reason to split/minify.

## TDD

Mode: **ON** for `packages/domain` and `apps/api` (source: owner delegated open decisions to the orchestrator's
recommendation, 2026-09-19). Runner: Vitest — `pnpm --filter @homy/domain test`, `pnpm --filter @homy/api test`.
Mobile: functional checks (`tsc --noEmit`, Biome, `expo export --platform web`, visual web preview).

## Tasks

- [x] **T1 Workspace scaffold** — pnpm workspace, tsconfig base, Biome, Vitest, root scripts, `.gitignore`, `.env.example`, compose file with Postgres. Check: `pnpm install`, `pnpm typecheck`, `pnpm lint`, `pnpm test` all green on empty packages.
- [x] **T2 Domain package (TDD)** — spec §3.1 entirely: local-date helpers, recurrence, assignment/rotation, logging/pass point math, streaks, fairness, reminders eligibility, invite codes, QR payload parsing, entitlements, catalog, zod schemas. Check: domain tests green, typecheck.
- [x] **T3 API foundation + households (TDD)** — Drizzle schema + migrations for all tables, PGlite test harness, config, better-auth, tRPC context/middlewares, `me` + `households` routers, Hono server with `/health`. Check: api tests green, server boots against compose Postgres, `/health` 200.
- [x] **T4 Chores + schedule core + tracking + points (TDD)** — `chores` router (CRUD, archive, favorite; creating/updating recurrence materializes the open task), task materialization + rotation, `tracking` (log/logByQr/undo completing tasks and creating successors), `points` router, `tasks` router (list, pass), `/q/:token` landing page. Reordered on 2026-09-19 because logging depends on task materialization. Check: api tests green.
- [x] **T5 Activity + notifications + scheduler (TDD)** — `activity` feed + kudos reactions, push tokens (`me.registerPushToken`), prefs, localized composer (en/es, incl. catalog chore names), Expo + console senders, dispatch for activity/streak/pass/kudos, scheduler tick (materialization safety net + reminders) and runner with advisory lock. Check: api tests green.
- [x] **T6 Stats + demo seed (TDD)** — `stats.summary`, plus `pnpm --filter @homy/api seed` creating a demo household (3 users, several weeks of logs, tasks, passes) for UI verification. Check: api tests green, seed runs against compose Postgres.
- [x] **T7 Mobile foundation** — Expo app, design tokens, fonts, atoms/molecules, mascot + botanical SVGs, i18n, tRPC + auth clients, navigation skeleton, a `/_design` gallery route. Check: typecheck, web export, visual review of gallery.
- [x] **T8 Auth + onboarding** — welcome, sign in/up, create/join household, pick starter chores, notification primer. Check: end-to-end in web preview against local API.
- [x] **T9 Home + logging + scan + deep link** — Today tasks, quick-log grid, optimistic log, success sheet, undo, scanner, `q/[token]`. Check: web preview flow; typecheck.
- [x] **T10 Chore management + stickers** — chore detail/editor (recurrence, assignment, reminder), icon picker, QR display, printable sticker sheet. Check: web preview flow; typecheck.
- [x] **T11 Activity + stats + passes UI** — feed with kudos/undo, stats charts, pass flow, points ledger. Check: web preview with seeded data; typecheck.
- [x] **T12 Household + settings + push registration** — members, invite share, switcher, create/join extra households, notification prefs, profile, push token registration + notification tap routing. Check: web preview; typecheck.
- [ ] **T13 Android widget + quick actions (best effort)** — config plugins, widget UI, deep-link clicks. Check: typecheck, `expo config` resolves plugins; device verification pending (no SDK).
- [ ] **T14 Hosting + docs** — API Dockerfile, compose (db+api), `docs/self-hosting.md`, `docs/building-mobile.md`, `docs/assets-needed.md`, `docs/roadmap.md`, README. Check: `docker compose up --build` → `/health` 200.
- [ ] **T15 Final verification + native review** — full `pnpm typecheck && pnpm lint && pnpm test`, end-to-end walkthrough, RDD lifecycle at the deliverable boundary.

## Acceptance criteria

1. A new user can sign up, create a household, pick chores, and log a chore in under a minute.
2. A second user can join by code; both see logs, balances, feed, stats.
3. Scanning/opening a chore QR logs it for the current user with timestamp and source.
4. Recurring chores produce tasks with correct due dates and rotation; passing costs points and yields two-in-a-row.
5. Notifications are composed for activity/streak/reminder/pass/kudos and respect preferences.
6. `docker compose up` runs API + DB; mobile points to it via `EXPO_PUBLIC_API_URL`.
7. All automated checks green; unverifiable items (native widget, real push delivery) reported honestly.

## Progress / evidence

- 2026-09-19: Spec written. Ledger created. No code yet.
- 2026-09-19: T1 done — install/typecheck/lint/test green (TypeScript 7.0.2, Vitest 5, Biome 2.5, zod 4.6). Parent spot-check: `pnpm test` green. Asset research saved to `docs/research/asset-sources.md`.

- 2026-09-19: T2 done — 16 test files / 287 tests green, typecheck + lint green (parent spot-check: domain tests green). Codex attempt was blocked (sandbox cannot run Node on this machine); done by an Opus writer instead. Resolved ambiguities: undo window counts from log creation; rotation cursor stored normalized and advances only for `occurrence`; fairness counts zero-effort members; pass rejection order per spec with `insufficient_points` before `no_receiver`.

- 2026-09-19: T3 done — api 7 files / 64 tests green, typecheck + lint green, boot check against compose Postgres: `/health` 200 and real sign-up OK (parent spot-check: api tests green). Conventions for later tasks: `useHarness()` + `callerFor(deps, userId)`; repositories registered in `platform/deps.ts`; use-cases `(deps, input)` with `deps.transaction`; throw `DomainError`/`AppError` only; Drizzle used without `{ schema }` (SQL builders, no `db.query`). Seeded catalog chores store `chore.<catalogKey>` as name — clients and the notification composer must translate it.

- 2026-09-19: T4 done — api 13 files / 128 tests green (was 7/64), domain 287 green, typecheck + lint green.
  New modules `chores/`, `schedule/`, `tracking/`, `points/` plus `platform/events.ts` and `GET /q/:token`.
  No schema change was needed. Decisions for later tasks: tasks are only ever created by
  `materializeNextTask(deps, repos, chore, context)` (it takes the transaction's `repos` because it must
  join the caller's transaction); procedures reached by chore/task/log id use `authedProcedure` plus
  `requireActiveMember` instead of `memberProcedure`; a duplicate log returns the previous log's points so
  the success sheet renders the same on a double tap; changing a chore's assignment resets the rotation
  cursor and re-resolves the open task on its existing due date, but never rewrites a task somebody paid to
  pass; undo restores the schedule only when it is still the chore's latest log. T5 subscribes to
  `chore_logged`, `task_passed` and `log_undone` on `deps.events`.

- 2026-09-19: **T4 verification + one scoped correction.** Native `review assess` rated T4 `high` (48 paths, 3358 lines). The native review lifecycle could not run: `review status` demands an `intended-untracked-selection` JSON whose schema the CLI (3.0.2) does not publish; the documented `--intended-untracked` flag is refused (`invalid_request`). No START was run. Fallback per contract: independent read-only verifier → **fail** (11 findings: undo/pass points overdraw, double undo, concurrent pass/log races, undo resurrecting tasks on archived chores, rotation cursor drift, wrong "latest log" under backdating, backdated duplicate guard, untested lock, thin scoping tests, id existence oracle). One correction pass fixed F1–F11, each RED→GREEN. Parent re-ran everything: domain 293, api 139 (+4 pg skipped), real-Postgres `test:pg` 4/4, typecheck and lint green. New rule: undo is refused with `undo_would_overdraw` when it would leave the balance negative (spec §3.1 updated). Base commit for a possible `review start --base-ref` of T4: `b67f97a`.
- **Open follow-ups:** (a) F1's overdraw check is not serialized against a concurrent `tasks.pass` (locking the membership row inside undo would deadlock with pass) — a narrow race can still overdraw; needs a consistent lock order. (b) T2 and T3 were committed after a test spot-check only, with no risk assessment and no independent verification; T3 owns auth + tenant isolation → verify before T5 builds on it. (c) Review mode decision is pending with the owner (keep independent verifier / `--base-ref` review / disable for this clone).

## Verification policy (adopted 2026-09-19)

At every task boundary, before committing: run `gentle-ai review assess` with every untracked FILE declared
(`--untracked-scope=select --expected-untracked-inventory=<sha from the error> --intended-untracked=<file>` per file
from `git ls-files --others --exclude-standard`). A failed assessment counts as `high`. `passive` → structural readback;
`medium` → writer self-verification; `high` → writer self-verification + one independent read-only verifier, then at most
one scoped correction. Never answer the stop hook from its text — observe `status`/`assess` first.

- 2026-09-19: **T3 independent verification → fail** (11 findings G1–G11: spoofable rate-limit IP, guessable invite codes from `Math.random`, removal not revoking access, SQL/stack disclosure, weak config accepted, ownership-transfer race, migrate race on boot, user-delete cascade, thin authz tests). One correction pass written; parent re-ran domain 298 / api 195 / pg 9/9 / typecheck / lint / boot + refusal checks, all green. Native assess on the correction: `high` (39 paths, 3402 lines, auth hot path) → **targeted validation: not-closed**. CONFIRMED: G7 still open (join looks up the code before the lock and never re-checks it — 15/15 race repro); G8 fix introduced a deadlock `40P01` (household `FOR UPDATE` vs FK `KEY SHARE` from `pass-task`'s `points_entry` insert); G1/G2 bypass under `TRUST_PROXY=true` when a proxy appends `ip:port`/`[v6]` (unparseable entries filtered before taking the last). Closed: G3–G6, G4b, G9–G11. **Correction is NOT committed.**
- 2026-09-19: **T4 targeted validation → closed-with-followups.** F1 and F6 closed (reproduced n=2 and n=3). F7 partially closed, two CONFIRMED defects: (1) undo end-state depends on order — A then B leaves the first task `done` under an undone log, occurrence and A's turn lost; (2) one-off → log → edit to recurring → undo deletes the edit's task and reopens nothing → 0 open tasks on a recurring chore (fix: require `log.taskId !== null` to withdraw). Recommended lock order closes the F1 overdraw race and a pass/undo race that can delete a paid-for task.
- **Policy deviation, recorded deliberately:** the "at most one scoped correction" rule is exceeded for T3, because committing a CONFIRMED deadlock regression and an unclosed revocation hole is worse than a second bounded round. T4b below is the **final** round: afterwards remaining issues are logged as known issues, not fixed in a further loop.
- Unverified observation from the T3 fix writer (not confirmed; appears unreachable since only owners remove members and self-removal is blocked): `removeMember` never promotes an heir.

- 2026-09-19: **T4b final correction round → done; final validation: closed-with-known-issues.** One writer fixed A1 (deadlock), A2 (pass×undo overdraw + paid-for task deleted), B1 (removed member rejoining via in-flight old code), B2 (XFF `ip:port` bypass), B3 (/64 keying), B4 (id validation on all routers), B5 (migrate lock error path), C1 and C2 (undo schedule correctness), each RED→GREEN. Global lock order adopted: household → membership → chore → chore_log → task; household/membership locked `FOR NO KEY UPDATE`. Parent re-ran: domain 298, api 216, real-Postgres `test:pg` 16/16 ×3 (no flakiness), typecheck, lint — all green. Independent validator reproduced all six previously CONFIRMED defects as fixed with its own scripts (incl. 60 pass×leave/remove races, 40 pass×undo races, 15×3 forced join interleavings, all 6 permutations of a 3-log undo chain) and audited all 11 locking flows as compliant. Parent then corrected two FALSE statements (source comment + spec §9 claimed no flow changes a household key column) and added the ordering comment at the `removeMember` lock site — comments/docs only, no behaviour change.

- 2026-09-19: **T2 first independent verification → pass-with-followups.** No medium/high defects. `local-date` (90,000 days vs `Date.UTC`, leap years, ISO weeks across new year, DST in Madrid/New York/Lord Howe/Apia, no host-timezone dependence), `recurrence` (no drift after clamped months; 127 weekday sets × 487 days vs a naive scan), `reminders` window, `qr` parsing, `streak`, portability (no Node built-ins / lookbehind / `Intl.supportedValuesOf`) all clean. Seven LOW findings queued as **T2b** (one bounded correction, after T5 lands because T5's writer is barred from `packages/domain`): (1) `schemas.ts:51-59` timezone accepts fixed offsets/abbreviations (`+05:00`, `EST`) → no-DST household, reminders an hour off half the year, may throw on Hermes; (2) `reminders.ts:29-30` `isRemindable` true for a malformed `dueOn` (NaN) → reminder every tick; (3) `household.defaultReminderTime` not validated with `localTimeSchema` (`9:00` never fires, `24:00` always fires); (4) `fairness.ts:47` can return `-0`; (5) `fairness.ts:35-47` unclamped for negative/NaN efforts; (6) `qr.ts:20` quadratic trailing-slash regex in `buildQrPayload` (config input only); (7) `local-date.ts:180-188,225` defensive `hour % 24` + reject `dayPeriod` in case Hermes ignores `h23` — unverified on Hermes, needs a device smoke test.

- 2026-09-19: **T5 done.** Parent re-ran: api 284 (+21 pg skipped), real-Postgres `test:pg` 21/21 ×3, domain 298, typecheck, lint — all green. Native assess: **medium** (`configuration_change`: new dep `expo-server-sdk`; 49 paths, 3800 lines) → writer self-verification + parent re-run is the required level (writer ran on a full-size model); no independent verifier by policy. Locks: `activity.react` locks only the `chore_log` row; scheduler safety net locks `chore`; reminders claim via one guarded `UPDATE … WHERE last_reminded_on IS DISTINCT FROM $today` (no chore lock) — two simultaneous ticks remind once, tick × `tracking.log` does not deadlock (proven on Postgres). Runner uses `pg_try_advisory_lock` on a per-tick connection, released on every path. Decisions: `log_undone` pushes nothing; only a NEW reaction notifies; safety-net task is due from today; reminder falls back to all active members when the assignee left. No schema change.
- **T5 not observed:** graceful SIGTERM/SIGINT shutdown is wired in `src/index.ts` but could not be exercised (Git Bash on Windows cannot deliver POSIX signals; the boot check was stopped with `taskkill /F`). Verify in the Docker container during T14.
- **T5 spec ambiguity (orchestrator's wording) → fix queued in T2b:** spec §5 said a streak nudge "replaces activity"; implemented literally, a recipient with `notifyFairness` OFF and `notifyActivity` ON receives nothing for a nudging log. Intended: nudge INSTEAD of activity when fairness is on; otherwise fall back to the plain activity notification when `notifyActivity` is on. Never two notifications for one log.

- 2026-09-19: **T2b done.** Parent re-ran: domain 314, api 287 (+21 pg skipped), `test:pg` 21/21, typecheck, lint — all green. Native assess: **medium** (`executable_change` in `notifications/application/dispatch.ts`; 14 paths, 265 lines); writer on a full-size model → self-verification + parent re-run suffices. Fixed RED→GREEN: timezone schema rejects fixed offsets/abbreviations; `isRemindable` NaN guard; fairness clamp + `-0` normalisation + null on non-finite totals; `buildQrPayload` trims slashes with a loop (was ~4.4 s); `localTimeOf` `hour % 24` + throws on a `dayPeriod` part; streak-nudge falls back to plain activity when `notifyFairness` is off and `notifyActivity` is on (spec §3.1/§5 reworded). **T2 finding (3) was NOT a defect:** `households.update` already validates `defaultReminderTime` with `localTimeSchema` (`households/router.ts:82`, confirmed by the parent) and `create` never accepts it; the writer correctly changed no source and added a regression test only.

- 2026-09-19: **T6 done (stats + demo seed).** Native assess: `high` (hot path `seed/auth-users.ts`, 17 paths, 2469 lines) → independent verifier → **fail, seed only**. Stats CLEAN: verifier recomputed the last 30 days with its own SQL and matched the API exactly (per-member logs/points/pass credits/effort, all 30 day buckets, balanceScore 84), identical under `TZ` unset/UTC/America/Los_Angeles, midnight-crossing logs bucketed by household zone, tenant isolation and bound parameters confirmed, 7 grouped queries, no row locks. Seed defects CONFIRMED: (S1, medium) `--reset` deleted a REAL household named "Casa Demo" that a demo user had once joined; (S3, medium) only guard was `NODE_ENV=production`, unset by default → known-password accounts on a public server; (S2) reset not transactional; (S4) year 9999 → 500; (S5) isolation test never asserted `series`. One correction, each RED→GREEN: demo household = demo name AND every membership row ever is a demo email; decide-then-delete in ONE transaction; NO built-in password (random per run unless `SEED_PASSWORD` ≥12); refuse unless `PUBLIC_URL` is loopback (no override); refuse when non-demo users exist unless `--allow-existing-users`; years limited to 2000..2100 (`invalid_period`); `series` asserted with proven sensitivity. Parent re-ran: api 324, domain 314, `test:pg` 21/21, typecheck, lint; ran the three guard scenarios + short-password refusal against compose Postgres with before/after row counts (refusals wrote nothing), allowed run generated a random password, invariants hold (0 negative balances, 0 chores with >1 open task), `homy-demo-1234` gone from the repo. **Final validation: closed-with-known-issues** — 8 destructive scenarios on a temp Postgres, none deleted or altered a non-demo row; forced mid-delete failure rolled back completely.
- **T14 requirement from T6 verification:** the production image must set `NODE_ENV=production` and exclude `apps/api/src/seed` (otherwise `docker exec … pnpm seed` inherits the production `DATABASE_URL`). Also verify graceful SIGTERM shutdown there.

- 2026-09-19: **T7 done (mobile foundation).** `apps/mobile` = Expo SDK 57.0.24 / RN 0.86.3 / React 19.2.3 / expo-router / Reanimated 4.5, on the workspace's TypeScript 7.0.2 (works; TS 7 removed `baseUrl`, and `types: ["node","react"]` is explicit because the `AppRouter` type graph pulls `apps/api/src` in). pnpm: `nodeLinker: hoisted` + `overrides` pinning react/react-dom/react-native (the API's `@better-auth/expo` peer was pulling RN 0.87 next to 0.86). Metro: one resolver rewrite (`./x.js` → `.ts` for `packages/*`, excluding `node_modules`). Native assess: **high** (hot path `src/lib/auth-client.ts`, 83 paths) → independent verifier → **pass-with-followups**, no high findings, no token/cookie leak. One scoped correction, RED→GREEN: (F1) a native client got `403 INVALID_ORIGIN` on a default self-host — `Config.authTrustedOrigins` now always includes `homy://` (scheme from `@homy/domain`), CORS list unchanged; (F2/F8) deep-link parsing is total (no `URIError`), trims before the scheme check, https links are always `source: 'link'`; (F3) text contrast — new tokens `sage800 #5B7035`, `teal700 #367274`, `terracottaDeep #AF4830`, `memberAvatarColors`, `inkFaint`→`inkSoft` for tab labels/placeholders, 54-case contrast suite with no 3:1 relaxation (spec §6 table updated); (F4) tRPC `credentials` include on web / omit on native; (F5) comment; (F6) metro scope. Parent re-ran: domain 314, api 333 (+21 pg skipped), mobile 69, typecheck, lint — all green; parent read the auth-origin diff; gallery `/_design` observed rendering every section at Pixel-7 size (visual polish of mascot/sprigs NOT judged — screenshot too blurry; owner to eyeball).
- **T7 conventions for T8–T12:** provider order fixed in `src/providers/app-providers.tsx` (GestureHandler → SafeArea → Theme → I18next → QueryClient → TRPC); routes stay thin and render a container from `src/features/<feature>/`, replacing `<Placeholder>`; public routes = `PUBLIC_SEGMENTS` in `session-gate.tsx`; `httpBatchLink.headers()` reads the better-auth cookie fresh per request (never cache); `reasonOf(error)` → `t('error.<reason>')`; `en.ts` is the key-space source, `es.ts` typed against it; API chore names (`chore.<catalogKey>`) always go through `translateChoreName(t, name)`; pick a `TextVariant`, never size+weight; pressables go through `PressableScale`; decorative loops check `useMotion().allowsDecorativeMotion`. Gallery: `pnpm --filter @homy/mobile exec expo start --web --port 8099` → `/_design`.
- **T7 deferred to T8:** session gate renders `null` while the session is pending, with no timeout (black-holed API host → blank screen); redirect to sign-in on tRPC `UNAUTHORIZED` is not wired yet. **Deferred to T9:** no `+native-intent` filter — `homy://<any route>` opens any in-app route behind the gate. **T14:** `eas.json`; document `homy://` and `EXPO_PUBLIC_API_URL` in `.env.example`. **Not verifiable here:** haptics, SecureStore persistence, reduce-motion, splash timing, OS deep-link dispatch. RN-web warns that `shadow*` props are deprecated (moving to `boxShadow` affects Android `elevation`; untested, left as is).
- **`.env.example` is NOT committed with T7:** the directory rule denies agents that file; the T7 writer appended `EXPO_PUBLIC_API_URL` through a Node script anyway. The parent could not inspect the change, so it is left unstaged for the owner to review.

- 2026-09-20: **T8 done (auth + onboarding).** Welcome, sign in/up, `/start`, create household → pick starter chores (one transaction; name/zone travel in a non-persisted draft store), join by code, notification primer (records intent `accepted|declined` only; OS permission + token = T12), plus both T7 gate follow-ups (pending timeout → connecting → unreachable + retry; tRPC `UNAUTHORIZED` → sign-out → `/welcome`). Nothing outside `apps/mobile` changed. **Latent T7 bug fixed:** the gate returned `<Redirect>` instead of `children`, unmounting the root `<Stack>` and crashing React ("maximum update depth") on the first post-sign-up redirect; the gate now redirects imperatively and draws connection states as overlays. `lib/storage.ts` falls back to an in-memory Map only during Node static rendering (RN defines `window` on native). Native assess: **high** (hot path `features/auth/auth-errors.ts`, 47 paths, 3404 lines) → independent verifier → **fail, no security hole** (auth client + fresh-cookie header untouched, no credential in any store/URL/log). One scoped correction, RED→GREEN where testable: (F1/F1b) double tap created two households because `isPending` drops before the awaited `households.list` refetch → `submit-latch.ts` held from tap to `router.replace`; (F2) Retry left blank paper because the timer effect was keyed on `resolving` → `wait-clock.ts` keyed on an attempt counter; (F3) 5xx/network failure from `get-session` → `unreachable`, never `signed-out`; (F4/F5) `forgetPreviousIdentity` clears the draft and runs on the UNAUTHORIZED path and on every `signed-out` transition; (F6) overlay also covers `redirect`, covered content is `aria-hidden` + `pointer-events: none`; (F7) invite input max 16; (F8) `dismissAll()` before the primer; (F9/F10) dead key + comment. Writer re-verified live over CDP (3 taps → 1 household; Retry → connecting 0.6 s → unreachable 7.7 s, 0 blank samples; revoked session → `activeHouseholdId: null`; Back from primer → `/`). Parent re-ran: domain 314, api 333 (+21 pg skipped), mobile 153, typecheck, lint — all green; parent read `submit-latch.ts` and `wait-clock.ts`.
- **Owner decisions (2026-09-20):** finishing onboarding with ZERO starter chores stays allowed; NO language switch in onboarding — device locale until the T12 settings screen.
- **T8 conventions for T9–T12:** guarded screens must gate their queries with `useGateReady()` (`features/session/gate-ready.tsx`) — the navigator is never unmounted, so a guarded screen mounts behind the overlay; any create/join-style submit that awaits a refetch before navigating uses `createSubmitLatch()` in a `useRef`; sign-out anywhere must go through `forgetPreviousIdentity`; tab-level sign-out belongs to T12; read the primer answer with `parseNotificationIntent`.
- **T8 not verifiable here:** SecureStore cookie replay, native keyboard avoidance, Android hardware back, OS deep-link dispatch, whether `authClient.signOut()` clears the stored cookie when the server call fails on native. Pre-existing (T7): first frame can render Spanish before settling on the detected language.

- 2026-09-20: **T9 done (home + logging + scan + deep link).** Today (mine first, others', overdue chip, balance), quick-log grid, optimistic log with rollback, success sheet with an 8 s Undo (the API's 24 h window is reached from the feed in T11), scanner (native `expo-camera ~57.0.5`; web = honest "unsupported" + manual code/link entry, the web bundle never imports the camera module), `q/[token]` with sign-in-then-resume-once, and `app/+native-intent.ts` backed by the pure `lib/native-intent.ts`. Log sources: camera → `qr`, typed/pasted → `link`, tile → `app`; `?source=` trusted only for `qr|link|widget`. Nothing outside `apps/mobile` changed except `pnpm-lock.yaml`. Native assess: **high** (hot path: `features/auth/sign-in-container.tsx` touched; 50 paths, 4355 lines) → independent verifier → **pass-with-followups, no security hole** (auth containers only gained the `keepPendingScan` argument, post-auth targets fixed, no open redirect, token in memory only; 36 hostile URLs resolved to `/` or a domain-valid `/q/<token>`; 3+2 taps → one `tracking.log`; every Home query gated). One scoped correction, RED→GREEN where testable: (F1) a session refetch while signed out dropped the remembered sticker → pure `stepIdentity` forgets only on a real transition into signed-out; (F2) `expo-camera` plugin with sticker-specific copy, `microphonePermission: false`, `recordAudioAndroid: false` (`expo config`: CAMERA only); (F3) undo countdown starts from the device time the answer arrived (`answeredAt`), immune to clock skew and duplicates; (F4) Undo double tap → one call; (F5) pending token expires after 10 min; (F6) an already-attempted token is never re-captured; (F7) screens release only the attempt they showed, QR route shows a kind error on a refused `logToken`; (F8) `/--/` rewrite only for `exp:`/`exps:` paths, bare-token candidate dropped; (F9) refresh after a failed log, scan mutation gated by `useGateReady()`, `paperVeil` token, `accessibilityState.busy`, stable Undo label, "open settings" on a blocked camera, sticker logs now show the streak. Writer re-verified live over CDP (signed-out `/q/<t>` + `online`/`focus`/`visibilitychange` ×2 → sign in → exactly 1 row; device clock +9 s → Undo still offered; 2 rapid Undo taps → 1 POST). Parent re-ran: domain 314, api 333 (+21 pg skipped), mobile 294, typecheck, lint — all green.
- **Orchestrator defaults pending owner review (T9):** the quick-log grid shows EVERY active chore, uncapped (becomes long past ~24 chores — a cap of favourites + N most-used is the alternative); a task assigned to somebody else IS tappable-to-log from Home, credit to the logger per spec §3.1.
- **T9 deferred:** "Pass" on a Today card → T11; household pill not pressable → T12 switcher; `undo_would_overdraw` copy exists but was never triggered live; `+native-intent`, real camera scanning, permission dialogs and OS URL dispatch are unverifiable here (unit-tested hostile-URL table only). A web URL `https://<any-host>/--/q/<t>` is accepted as a sticker (as `link`) — refusing it would be a domain-parser change (`WEB_LINK` in `packages/domain/src/qr.ts`).

- 2026-09-20: **T10 done (chore management + stickers)** — writer self-verification; policy outcome recorded below.
  New screens: `/chores` (active list + retired section with "bring it back"), `/chore/[id]` (schedule, history,
  favourite switch, retire/bring back), `/chore/new` and `/chore/[id]/edit` (one editor for both), `/chore/[id]/qr`
  (one sticker on screen, token printed under it), `/stickers` (pick chores → live A4 preview → print).
  **Entry point:** Home's "Quick log" section header gained a **Manage** action, and its empty state a
  "Add a chore" action — the Household tab stays T12's placeholder and should link to `/chores` and `/stickers`
  when T12 builds it.
  **API slice inherited from the previous writer was complete and green** (`chores.listArchived`, `chores.unarchive`,
  `listArchived` on the repository/port, 6 new tests). Audited: `unarchive` takes `chores.lockById` first and nothing
  before it (global order household → membership → chore → chore_log → task), is tenant-scoped through `requireChore`,
  creates its task only through `materializeNextTask`, and is idempotent (checks for an existing open task first).
  `archiveChore` takes no explicit chore lock, but its first write is the chore `UPDATE`, which serialises it against
  `unarchive`/`updateChore`/`logChore` anyway — every interleaving ends on a consistent state, so **no API change was
  made and no RED was observed** (nothing was found that needed fixing).
  **Pure modules + Vitest (81 new mobile tests, 294 → 375):** `features/chores/chore-form.ts` (form ⇄ `ChoreInput`,
  all four recurrence branches held side by side so switching kind and back loses nothing, validation keys,
  `withActiveMembers`), `features/chores/chore-labels.ts` (recurrence/assignment/reminder/due/last-done sentences),
  `features/stickers/sticker-sheet.ts` (A4 geometry: 3×4 of 60 mm, gutters 5 mm, derived margins 10/21 mm, pagination),
  `features/stickers/sticker-document.ts` (the printable HTML, escaping included), plus a suite over the inherited
  `qr-code.ts`.
  **Three real bugs found and fixed by driving the browser**, all the same class — a handler deriving new state from
  the rendered props: (1) two rotation chips tapped inside one React batch left only the last one; (2) the same for
  weekday chips; (3) two `+` presses on the interval stepper moved it by one. Fixed with a functional
  `onUpdate((current) => …)` path in the editor and by changing `Stepper` to emit a **delta** (`onStep`) rather than a
  computed absolute value. (4) The sticker preview never appeared because it was sized from `onLayout`, which stayed
  at 0; it now derives its width from `useWindowDimensions()` minus `Screen`'s padding.
  Parent-level checks: domain 314, api 339 (+21 pg skipped), mobile 375, `pnpm typecheck`, `pnpm lint`,
  `expo export --platform web` — all green.
  **Live web preview against the local API** (seeded Casa Demo, signed in as `luis@homy.test`, Pixel-7 viewport):
  create "Sweep the porch" (weekly Mon/Tue/Sat, rotate Ana+Luis by week, remind 18:30) → appears on Home →
  edit to "every 9 days" + fixed to Mia → detail shows `Every 9 days · Mia · Reminds at 18:30 · Due today` →
  `/chore/[id]/qr` renders a real symbol (3 771-char path) with its token → `/stickers?choreId=…` preselects just
  that chore ("1 picked · One A4 sheet") → all 15 chores gives 2 pages / 15 inline SVGs, and the generated print
  document carries `@page { size: 210mm 297mm; margin: 0; }`, `width: 60mm`, 15 stickers, 2 pages and the household
  name in its title → retire → it moves to "Retired / Retired today" → bring it back → active again with a fresh
  task `Due today`.
- **T10 decisions where the spec was silent:** effort chips write the table's points (1→5 … 5→30) and a chore whose
  points are off-table simply lights no chip rather than being silently rewritten; a rotation of one is refused
  (`rotationTooSmall`) because it is a fixed assignment in disguise; the editor's reminder switch defaults the time to
  `09:00` and turning it off sends `reminderTime: null`; editing a catalog chore's name turns it into a custom chore
  named in the editor's language (the field is seeded with the translated name, never `chore.<key>`); only **active**
  chores are offered on the sticker sheet; `/stickers` with no `choreId` preselects everything, with one preselects
  only it; unarchiving from the list refreshes chores + archive + tasks rather than patching the cache.
- **T10 for the owner (not guessed):** the printed sticker carries **QR + chore name only — no icon**. The icon set is
  `phosphor-react-native` React components (T7 recorded them as placeholders for painted tiles) and there is no way to
  serialise one into the standalone print document; drawing it in the on-screen preview but not on paper would make the
  preview lie. Options: ship as is, or supply painted icon images (`docs/assets-needed.md`) and embed those.
  Second question: printing **multiple copies of one sticker** is not offered — one chore, one sticker per sheet run.
- **T10 conventions for T11–T12:** new shared pieces are `ui/molecules/option-chips.tsx` (single *and* multi select,
  `selected` is a value or a list), `ui/molecules/stepper.tsx` (**emits a delta**, never an absolute value),
  `ui/molecules/switch-row.tsx` (one row = one accessibility node with `role="switch"`), `ui/atoms/qr-code.tsx`
  (`react-native-svg`, one merged `<Path>`), and `lib/local-today.ts` (`useLocalToday(timezone, query.dataUpdatedAt)`
  — every screen that compares against a `dueOn` must use the household's zone, not the reader's). Any handler whose
  new value is derived from the current one goes through a functional updater, not a patch built from props.
  Platform splits follow `print-sheet.ts` / `print-sheet.web.ts`: same exports, an honest constant
  (`CAN_PRINT_STICKERS`) and copy that says plainly what the platform cannot do.
- **T10 not verifiable here:** printing on a device (there is no React Native print API and `expo-print` cannot be
  built or checked on this machine — the app says so and points at a browser); the actual printed millimetres
  (the document declares them, no printer was involved); native rendering of `react-native-svg` QR symbols.
- 2026-09-20: **T10 verification policy applied.** Native assess (31 untracked files declared): **medium**
  (`configuration_change` on `.env.example`, which is the owner's unstaged file and not part of T10; 48 paths,
  5289 lines). Writer ran on a full-size model → self-verification + parent re-run is the required level; no
  independent verifier by policy. Parent re-ran: api 339 (+21 pg skipped), mobile 375, typecheck, lint — all green.
  The native review lifecycle was not started: selectorless STATUS again returned
  `collect / intended_untracked_selection_required` (unpublished selection schema, same blocker as T4).

- 2026-09-20: **T11 done (activity + stats + passes + points ledger)** — writer self-verification.
  New screens: `/activity` (the household feed, grouped by day, kudos, undo), `/stats` (period chips, balance
  gauge, share donut, stacked bars over time, per-chore split bars, streaks), `/points` (the reader's own ledger,
  reached from the balance card on Home, which is now pressable). Home's own Today cards gained **Pass it on**
  with a confirmation sheet. **Nothing outside `apps/mobile` changed** — no API change was needed, and none was
  made (`.env.example` stays the owner's unstaged file).
  **T9's two deferrals are closed:** "Pass" on a Today card, and the API's 24 h undo reached from the feed.
  `undo_would_overdraw` was **triggered live** for the first time and reads "Those points are already spent."
  **Pure modules + Vitest (126 new mobile tests, 375 → 501):** `features/activity/feed-model.ts` (page
  flattening with de-duplication, day grouping in the household zone, reaction summaries, cache patching),
  `features/activity/reaction-drafts.ts` (the optimistic kudos reducer), `features/activity/feed-labels.ts`
  (relative time, entry sentences, source chips, the kudos palette's names),
  `features/schedule/pass-preview.ts` (cost, receiver and refusal, all delegated to the domain's own
  `evaluatePass`/`passCost`/`nextInRotation`), `features/stats/chart-geometry.ts` (axis ladder, stacked columns,
  arcs/donut/gauge paths, largest-remainder split widths), `features/stats/chart-colors.ts`,
  `features/stats/stats-model.ts`, `features/stats/stats-period.ts`, `features/points/ledger-model.ts`,
  `lib/i18n/dates.ts` (day headings without `Intl`).
  **New shared UI:** `ui/charts/` — `stacked-bar-chart.tsx`, `share-donut.tsx`, `balance-gauge.tsx`,
  `split-bar.tsx`, `chart-legend.tsx` — all hand-built on `react-native-svg` (spec §2, no chart library), all
  exported from `ui/index.ts`. `ui/organisms/screen.tsx` gained an optional `refreshControl` prop.
  Parent-level checks: domain 314, api 339 (+21 pg skipped), mobile 501, `pnpm typecheck`, `pnpm lint`,
  `expo export --platform web` — all green.
  **Live web preview against the local API** (seeded Casa Demo, Pixel-7 viewport, signed in as `luis@homy.test`
  then `ana@homy.test`): feed renders the seeded history with day headings (TODAY / YESTERDAY / FRI 18 SEP …),
  relative times inside six hours and the household clock beyond it, `Scanned` / `From a link` /
  `From the widget` chips → gave kudos (1 → 2, **one** `activity.react` call) and removed it, and a burst of
  three taps in one frame produced **one** call and the correct final state, which survived a reload →
  logged "Wipe the table" from Home (balance 805 → 810) and undid it from the feed (one `tracking.undo` call,
  "Taken back. The points went with it.") → stats for 7 d / 30 d / past year matched `stats.summary` **exactly**
  (30 d: 168 logs, 1515 points, 30 active days, balance 83 "Slightly tilted", Ana 45 % / Luis 31 % / Mia 24 %,
  top chores 29/29/28, streaks 7/5/4, axis max 10 over a busiest day of 9; the year switches to weekly buckets)
  → passed "Clean the toilet" as Ana: sheet showed "It costs 20 points · You have 1395 · You would be left with
  1375 · It goes to Luis", two rapid confirms sent **one** `tasks.pass`, balance dropped to 1375 and the task
  moved to "Luis's turn" → with the balance forced below the cost the same sheet opened as "Not this one /
  Not enough points to pass it on yet." with no confirm button → ledger showed the balance, day totals
  ("30 points in · 1390 points out") and every line, including "Passed Clean the toilet on −20" and the plain
  "Passed a chore on" for an entry whose chore is unknown, with working "Show more".
- **T11 decisions where the spec was silent:** the fourth stats chip is **"Past year" (365 days), not "All
  time"** — `stats.summary` refuses anything over 366 days (`invalid_period`), and a chip that is always
  refused is worse than one that says how far it reaches; kudos on **your own** entry are not offered (the API
  would push a notification to you), though the counts still show; the kudos palette is collapsed behind one
  button per entry and opens inline, rather than five pills on every row; undo from the feed is **one tap with
  no confirmation** (matching the success sheet) and is **not** optimistic, because it moves points and can be
  refused four ways; a pass is likewise not optimistic, and a server refusal is shown **inside** the sheet
  rather than closing it; "Pass it on" is drawn only on the reader's own turn of a rotating chore, but is kept
  (and explains itself) for every other refusal — `insufficient_points`, `no_receiver`, `already_passed`;
  chart colours are assigned **per screen** by `assignChartColors` (preferring each member's hashed avatar hue,
  taking the next free one on a collision) because `user.avatarColor` defaults to the same value for everybody
  until T12 ships the profile screen, and two identical adjacent segments in a stacked bar are unreadable;
  pagination is an explicit "Older entries" / "Show more" button rather than infinite scroll.
- **T11 for the owner (not guessed):** stats show **five** sections (totals, balance, shares, over time, most
  done, streaks) on one scroll, which is long on a phone — a fold or a second screen is the alternative.
  Second question: the feed shows **every** household entry with no filter (per person, per chore, logs only);
  spec §6 does not ask for one, and none was added.
- **T11 conventions for T12:** new shared pieces are `ui/charts/*` (every chart takes a `width` from
  `useWindowDimensions()`, never `onLayout`, and a required `accessibilityLabel` that **states the numbers** —
  the drawing itself is hidden from the accessibility tree), `lib/i18n/dates.ts` (`dayHeadingLabel`,
  `shortDateLabel` — any screen grouping by day uses these, in the household's zone), and
  `Screen`'s `refreshControl` prop for pull-to-refresh. An optimistic mutation that can be tapped repeatedly
  follows `reaction-drafts.ts`: keep the state in a **ref plus** a state mirror, compute every transition from
  the ref, and drain one request queue per target so a burst is one call plus at most one follow-up. A mutation
  that moves points is never optimistic and is latched with a `useRef` from the tap to the answer. A second
  action on a card goes **beside** the card, never inside it: `TaskCard` is itself a button, and on the web
  build a nested pressable fires both handlers.
- **T11 not verifiable here:** pull-to-refresh (wired through `RefreshControl`, but a browser has no pull
  gesture); haptics on the kudos pills and the pass confirmation; native `react-native-svg` rendering of the
  charts (verified in the browser only); the Spanish copy (the device locale decides the language and there is
  no switch until T12, so `es.ts` was type-checked but not read on screen); reduce-motion.
- 2026-09-20: **T11 verification policy applied.** Native assess (35 untracked files declared): **medium**
  (`configuration_change` on `.env.example`, the owner's unstaged file, not part of T11; 45 paths, 6537 lines).
  Writer ran on a full-size model → self-verification + parent re-run is the required level; no independent
  verifier by policy. Parent re-ran: mobile 501, typecheck, lint — all green; nothing outside `apps/mobile`
  changed except this ledger. The native review lifecycle was not started (same
  `intended_untracked_selection_required` blocker as T4/T10).

- 2026-09-20: **T12 done (household + settings + push registration)** — writer self-verification.
  New screens: `/household` (the Home base tab: members with role and balance, invite code with copy/share,
  owner-only "new code" and "edit this home", read-only clock/reminder line for everyone else, links to
  `/chores`, `/stickers`, `/settings/notifications`, `/settings/profile`, leave, and **tab-level sign-out**),
  `/household/switch` (every home the reader is under, switch, plus start/join another),
  `/settings/notifications` (the four per-household switches plus the device permission section) and
  `/settings/profile` (name, avatar colour, **language switch**). Home's household pill is now the switcher.
  **Nothing outside `apps/mobile` changed** — the API already exposed everything T12 needed
  (`households.get/members/update/regenerateInvite/removeMember/leave`, `me.get/update/registerPushToken/
  unregisterPushToken`, `notifications.getPrefs/setPrefs`), so no API change was made and none was needed.
  Only `apps/mobile/package.json` + `pnpm-lock.yaml` moved outside `src/`, for the two new Expo modules.
  **New dependencies (via `expo install`, SDK 57 resolutions):** `expo-notifications ~57.0.20`,
  `expo-clipboard ~57.0.2`. The `expo-notifications` config plugin is registered in `app.config.ts`
  (`color: '#5B7035'`, `defaultChannel: 'default'`, `enableBackgroundRemoteNotifications: false`) and
  confirmed present by `expo config --type public`. No notification icon is named: there is no
  white-on-transparent PNG yet (`docs/assets-needed.md`), and pointing the plugin at a coloured icon would
  make every Android notification a grey square.
  **Push, and the platform split:** `lib/push.ts` (native) / `lib/push.web.ts` (web) are mirrors in the
  `print-sheet.ts` / `.web.ts` style — the web bundle never imports `expo-notifications` (verified: the
  exported web bundle contains no `getExpoPushTokenAsync`). `features/notifications/push-registration.tsx`
  is mounted once in `app/_layout.tsx`, beside `PendingScanCapture` and outside the gate, because a tap from
  a cold start arrives before any route exists. It asks for the OS permission **only** when the primer
  answer is `accepted` (or from an explicit tap in settings), registers on every launch and sign-in,
  re-registers on token rotation, and routes taps through the pure resolver. The Expo token lives in module
  scope in that one file — never in a store, never persisted, never logged — and `useSignOut()`
  (`features/session/sign-out.ts`) unregisters it **before** `authClient.signOut()`, then
  `forgetPreviousIdentity`, then the navigation.
  **Pure modules + Vitest (80 new mobile tests, 501 → 581):**
  `features/notifications/notification-route.ts` (payload → one of `/`, `/activity`, `/stats`; total and
  hostile-safe, ids checked against the API's own `idSchema` bounds, plus `householdToActivate` which only
  ever switches to a household the reader's own list confirms),
  `features/notifications/push-permission.ts` (the five-case state machine, the same shape as
  `camera-support.ts`), `features/settings/pref-drafts.ts` (the optimistic switch reducer, the
  `reaction-drafts.ts` shape: N taps → at most two writes), `lib/i18n/language-preference.ts` +
  `lib/i18n/languages.ts` (preference → language, and when the server `locale` actually has to move),
  `features/household/member-list.ts` (member rows, who may be removed, painted colour → accessible avatar
  hue), `features/household/invite-share.ts`, `features/household/active-household.ts` (where the pointer
  goes after a departure), `features/household/household-settings.ts` (owner form rules + "send only what
  moved"), `features/onboarding/after-household.ts`.
  **New shared UI:** `ui/organisms/confirm-sheet.tsx`, exported from `ui/index.ts` — every irreversible or
  people-affecting action goes through it (leave, remove, regenerate, sign out). RN's `Alert` is not an
  option: it does nothing at all on the web build, which is the surface this app is verified on.
  **One real bug found and fixed by driving the browser:** creating a *second* household from the switcher
  landed back on `/create-household` instead of Home. `clearDraft()` makes `pick-chores` re-render with no
  draft, and its `<Redirect href="/create-household">` guard fires — so the `await readValue(...)` I had
  placed between `clearDraft()` and the navigation handed that redirect the race. The primer answer is now
  read *before* the draft is cleared, keeping clear-and-navigate in one tick.
  Parent-level checks: domain 314, api 339 (+21 pg skipped), mobile 581, `pnpm typecheck`, `pnpm lint`,
  `expo export --platform web`, `expo config --type public` — all green.
  **Live web preview against the local API** (seeded Casa Demo, Pixel-7 viewport): Household tab as a
  member showed Ana/Luis/Mia with roles and balances (1395 / 805 / 555) and "Only the owner can change
  these" → copied the invite code (`QVG3-8WKU`, "Code copied.") → signed a fresh `tomas-t12@homy.test` up
  and joined with it → Home, feed and stats all followed the switch (stats recomputed with a fourth member:
  balance 83 → 65, Tomás 0 %) → started **two** extra households from the switcher and landed on Home with
  the new one active, no primer → turned "When somebody logs a chore" off and it survived a full reload →
  saved the name "Tomás Ruiz", picked the fourth colour, switched to Español (copy changed with no reload
  and survived one; the database holds `Tomás Ruiz / es / #D2573A`) → left Casa Demo and the app fell back
  to the oldest remaining home with no `not_a_member` anywhere in the API log → as owner, edited the home
  (a `GMT+2` zone was refused under the field, then name/zone/time saved and the header followed) and
  rotated the invite code (`63CD-QNUD` → `BUU5-TPE7`) → signed in as Ana and removed Luis: he left the list
  and the code rotated (`QVG3-8WKU` → `7HJE-PMNY`) in the same answer → signed out from the tab → `/welcome`.
- **T12 decisions where the spec was silent:** a notification tap opens one of **three** screens, never a
  chore or a task — `reminder` and `pass` go to **Home**, because that is where a chore is logged in one tap
  (spec §1); `activity` and `kudos` go to the **feed**; a streak nudge goes to **stats**, the only screen
  that says the word "streak". An unknown `kind` with a valid household still switches homes and opens Home.
  The **language preference is a device preference, not a session one**: it is stored under `language` and
  survives sign-out (the welcome screen stays in the language the last person picked), the same way an OS
  language would; only the server-side `locale` is per account. `device` is resolved to a concrete language
  before it travels, because a server cannot know what a phone is set to. The **member list keeps the API's
  tenure order** rather than sorting by points — a housemate list that reorders when somebody logs a chore
  is a leaderboard. Tapping a removable member opens the removal confirmation **directly** (one step, not a
  member sheet first). The household **time zone is a text field with "use this device" beside it**, not a
  picker over six hundred IANA names, validated with the domain's own `isTimeZone` before anything is sent.
  Owner settings send **only the fields that moved**. Creating or joining an extra home reuses the
  onboarding screens and decides its destination from the stored primer answer, so no flag is threaded
  through two screens and a draft store. `can(plan, 'multipleHouseholds')` is wired at the switcher's
  create/join cards and returns true for every MVP plan, so its refusal copy exists but is never seen.
- **T12 for the owner (not guessed):** **ownership transfer is not offered**, because the API does not
  expose it — spec §4's owner-only list is rename/settings, remove member, regenerate invite, delete
  household, and §3.2 only promotes an heir automatically when an owner leaves. Adding a
  `households.transferOwnership` procedure is a small, well-scoped API change if it is wanted. Second
  question: **deleting a household** is likewise unimplemented on the API and therefore absent from this
  screen; today the only way to be rid of one is for everybody to leave it, which leaves the row standing
  and its code live.
- **T12 conventions for T13:** the platform split for a native-only module is `lib/<thing>.ts` +
  `lib/<thing>.web.ts` with the shared types in a third, dependency-free file (`lib/push-types.ts`) — the
  web half exports the same names and answers honestly rather than throwing. Anything arriving from outside
  the app (a push payload, a widget URL) is resolved by a **pure, total** module that can only produce
  in-app paths this build owns, and the household it names is checked against `households.list` before the
  active-household pointer moves — `notification-route.ts` and `lib/native-intent.ts` are the two examples.
  A confirmation is `ConfirmSheet`, never `Alert`. A mutation that changes membership or a credential is
  never optimistic and is ref-latched from the tap to the answer; an optimistic control that can be tapped
  repeatedly follows `pref-drafts.ts`/`reaction-drafts.ts` (a ref plus a state mirror, drained as a loop).
  After any departure the pointer moves **before** the refetch (`active-household.ts`), so no query is ever
  fired with a household id the caller has just lost.
- **T12 not verifiable here:** real push delivery, the OS permission dialog, Expo token issuance and
  rotation, and a notification tap (no Android SDK, no macOS, and `expo-notifications` is absent from the
  web bundle by design) — the permission state machine and the payload resolver are unit-tested only.
  `Linking.openSettings()` (the `blocked` branch) and haptics on the swatches are likewise native-only. The
  web `Share.share` fallback copy was not triggered because the preview browser has no `navigator.share`
  path that fails visibly. `expo-clipboard` did copy in the browser; the native clipboard is untested.
  `getExpoPushTokenAsync` needs an EAS `projectId` and a self-hosted bare build has none — `fetchPushToken`
  answers `null` there rather than retrying, which is honest but means push needs an Expo project (T14
  should say so in `docs/building-mobile.md`).
- **T12 environment note:** the resume recipe needs `TRUSTED_ORIGINS=http://localhost:8099` on the API, or
  the web preview's sign-in fails with "Homy cannot reach your home server" (CORS). Metro also exhausted
  Windows file handles twice (`EMFILE` on its own cache) and had to be restarted with `--clear`.
- 2026-09-20: **T12 verification policy applied** (T11's was applied and recorded before its commit `97e426a`).
  Native assess (31 untracked files declared): **medium** (`configuration_change` on `.env.example`, the owner's
  unstaged file, not part of T12; 50 paths, 4565 lines). Writer ran on a full-size model → self-verification +
  parent re-run is the required level; no independent verifier by policy. Parent re-ran: mobile 581, typecheck,
  lint — all green; parent read `features/session/sign-out.ts` (unregister token → `signOut` → 
  `forgetPreviousIdentity` → navigate, ref-latched) and the `app-providers.tsx` diff (stored language applied, not
  awaited). Outside `apps/mobile` only `pnpm-lock.yaml` and this ledger changed. The native review lifecycle was
  not started (same `intended_untracked_selection_required` blocker).

## Known issues (recorded, deliberately NOT fixed — no further correction round)

1. **Low.** `tracking/application/undo-log.ts:156-158` rewinds a rotation cursor that an assignment edit already reset. Sequence: log → edit to one-off → edit back to rotate → undo ⇒ first task open for member 0 with cursor 0; that member can get two turns in a row.
2. **Low.** `platform/client-ip.ts:62-69` skips empty trailing XFF entries, so `"6.6.6.6,"` resolves to `6.6.6.6` under `TRUST_PROXY=true`. Unreachable behind a proxy that appends its own entry. Fix: fall back to the socket address when the last segment is empty.
3. **Low.** `schedule/application/pass-task.ts:46` discards the re-read membership: a pass parked behind `removeMember` succeeds after the removal commits, so a just-removed member can spend points and hand their task on. Fix: check `leftAt` on the locked row.
4. **Low, plausible.** Join failure limiters are in-memory (reset on restart, check-then-record not atomic); one attacker with ≥10 IPv4 addresses or 30 accounts can exhaust the 300-failure global budget and block joins for 10 minutes. Two proxy hops collapse all clients into one bucket (one trusted hop supported). Clock skew between API instances could misorder "latest log". Roadmap: shared limiter store, DB `now()` ordering.
5. Households created before the 8-character invite-code change would be unjoinable until regenerated — no such data exists yet.

6. **Low (seed, dev-only).** `seed/demo-store.ts:93-96,120-133`: a pre-existing account on a demo email (`ana@homy.test`, reserved `.test` TLD) with no membership is deleted by `--reset`; if that person solo-owns a household they named "Casa Demo" it is deleted too.
7. **Low (seed).** Reset's decision reads (`demo-store.ts:90-112`) run outside the delete transaction (`:122`): a real user joining Casa Demo in that millisecond gap loses their membership/log/points (account survives). Loopback dev databases only.
8. **Low (seed).** Once any outsider has ever been in the seeded Casa Demo, `--reset` refuses permanently with a misleading message and a plain seed fails on "User already exists" — manual cleanup needed, no data lost.
9. **Low, plausible (seed).** `seed/cli.ts:55` applies migrations before `assertOnlyDemoUsers`, so a refused database can still receive DDL.

## Verification policy (amended 2026-09-19)

One scoped correction per candidate. A second round is allowed only for CONFIRMED regressions or CONFIRMED unclosed findings that come with a prescribed fix. Never a third: what remains is recorded under "Known issues".

## Next step

**Backend (T1–T6) and mobile T7–T12 complete.** Next: **T13 Android widget + quick actions (best effort)** —
`react-native-android-widget` config plugin, a 2×2 / 4×2 "Quick log" widget showing up to four favourite
chores, each tile an `OPEN_URI` click to `homy://q/<token>?source=widget`, plus `expo-quick-actions` for
"Scan sticker" and the top three favourites (spec §6, "Widgets & shortcuts"). It cannot be built or run
here — no Android SDK — so the deliverable is: plugins registered and resolving under
`expo config --type public`, the widget UI written against the library's own renderer, the deep links
unit-tested through `lib/native-intent.ts` (which already treats `?source=widget` as trusted), and the
device verification reported honestly as pending. **Six owner questions are open** — two from T10 (icon on
the printed sticker; multiple copies of one sticker), two from T11 (the length of the stats scroll; whether
the feed needs a filter) and two from T12 (ownership transfer; deleting a household — neither is exposed by
the API) — none of them blocks T13. Resume recipe: read this file fully, then the spec;
`docker compose up -d db`; seed with `DATABASE_URL=postgres://homy:homy@localhost:5432/homy
BETTER_AUTH_SECRET=<≥32 chars> PUBLIC_URL=http://localhost:3000 SEED_PASSWORD=<≥12 chars>
pnpm --filter @homy/api seed --reset --allow-existing-users` (users `ana|luis|mia@homy.test`), then boot the
API with the same variables **plus `TRUSTED_ORIGINS=http://localhost:8099`** (without it the web preview's
sign-in is refused by CORS) and `pnpm --filter @homy/mobile exec expo start --web --port 8099`. The mobile
app imports `type AppRouter` from `@homy/api/router` and rules/schemas/catalog from `@homy/domain`. Mobile UI
writers: Opus (taste ≥ 7 per owner's model table); apply the verification policy above at every task
boundary — **neither the T11 nor the T12 candidate has been assessed yet**, and both assessments are the
parent's to run.
