# ODD Feature: hofy-mvp

Locator: `odd/tasks/hofy-mvp.md` · Engram mirror topic: `odd/homy-mvp/tasks` · Spec: `docs/superpowers/specs/2026-09-19-hofy-mvp-design.md`

## Objective

Build the Hofy MVP: a cozy, self-hostable household-chore tracker (Expo mobile app + Hono/tRPC/Postgres API)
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
recommendation, 2026-09-19). Runner: Vitest — `pnpm --filter @hofy/domain test`, `pnpm --filter @hofy/api test`.
Mobile: functional checks (`tsc --noEmit`, Biome, `expo export --platform web`, visual web preview).

## Tasks

- [x] **T1 Workspace scaffold** — pnpm workspace, tsconfig base, Biome, Vitest, root scripts, `.gitignore`, `.env.example`, compose file with Postgres. Check: `pnpm install`, `pnpm typecheck`, `pnpm lint`, `pnpm test` all green on empty packages.
- [x] **T2 Domain package (TDD)** — spec §3.1 entirely: local-date helpers, recurrence, assignment/rotation, logging/pass point math, streaks, fairness, reminders eligibility, invite codes, QR payload parsing, entitlements, catalog, zod schemas. Check: domain tests green, typecheck.
- [x] **T3 API foundation + households (TDD)** — Drizzle schema + migrations for all tables, PGlite test harness, config, better-auth, tRPC context/middlewares, `me` + `households` routers, Hono server with `/health`. Check: api tests green, server boots against compose Postgres, `/health` 200.
- [x] **T4 Chores + schedule core + tracking + points (TDD)** — `chores` router (CRUD, archive, favorite; creating/updating recurrence materializes the open task), task materialization + rotation, `tracking` (log/logByQr/undo completing tasks and creating successors), `points` router, `tasks` router (list, pass), `/q/:token` landing page. Reordered on 2026-09-19 because logging depends on task materialization. Check: api tests green.
- [x] **T5 Activity + notifications + scheduler (TDD)** — `activity` feed + kudos reactions, push tokens (`me.registerPushToken`), prefs, localized composer (en/es, incl. catalog chore names), Expo + console senders, dispatch for activity/streak/pass/kudos, scheduler tick (materialization safety net + reminders) and runner with advisory lock. Check: api tests green.
- [x] **T6 Stats + demo seed (TDD)** — `stats.summary`, plus `pnpm --filter @hofy/api seed` creating a demo household (3 users, several weeks of logs, tasks, passes) for UI verification. Check: api tests green, seed runs against compose Postgres.
- [x] **T7 Mobile foundation** — Expo app, design tokens, fonts, atoms/molecules, mascot + botanical SVGs, i18n, tRPC + auth clients, navigation skeleton, a `/_design` gallery route. Check: typecheck, web export, visual review of gallery.
- [x] **T8 Auth + onboarding** — welcome, sign in/up, create/join household, pick starter chores, notification primer. Check: end-to-end in web preview against local API.
- [x] **T9 Home + logging + scan + deep link** — Today tasks, quick-log grid, optimistic log, success sheet, undo, scanner, `q/[token]`. Check: web preview flow; typecheck.
- [x] **T10 Chore management + stickers** — chore detail/editor (recurrence, assignment, reminder), icon picker, QR display, printable sticker sheet. Check: web preview flow; typecheck.
- [x] **T11 Activity + stats + passes UI** — feed with kudos/undo, stats charts, pass flow, points ledger. Check: web preview with seeded data; typecheck.
- [x] **T12 Household + settings + push registration** — members, invite share, switcher, create/join extra households, notification prefs, profile, push token registration + notification tap routing. Check: web preview; typecheck.
- [x] **T13 Android widget + quick actions (best effort)** — config plugins, widget UI, deep-link clicks. Check: typecheck, `expo config` resolves plugins; device verification pending (no SDK).
- [x] **T14 Hosting + docs** — API Dockerfile, compose (db+api), `docs/self-hosting.md`, `docs/building-mobile.md`, `docs/assets-needed.md`, `docs/roadmap.md`, README. Check: `docker compose up --build` → `/health` 200.
- [x] **T15 Final verification + native review** — full `pnpm typecheck && pnpm lint && pnpm test`, end-to-end walkthrough, one scoped correction (W1–W4). Check: all seven acceptance criteria met against the production container; suites, typecheck, lint and web export green on the corrected tree. The native RDD lifecycle at the deliverable boundary is the parent's to run.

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

- 2026-09-19: **T6 done (stats + demo seed).** Native assess: `high` (hot path `seed/auth-users.ts`, 17 paths, 2469 lines) → independent verifier → **fail, seed only**. Stats CLEAN: verifier recomputed the last 30 days with its own SQL and matched the API exactly (per-member logs/points/pass credits/effort, all 30 day buckets, balanceScore 84), identical under `TZ` unset/UTC/America/Los_Angeles, midnight-crossing logs bucketed by household zone, tenant isolation and bound parameters confirmed, 7 grouped queries, no row locks. Seed defects CONFIRMED: (S1, medium) `--reset` deleted a REAL household named "Casa Demo" that a demo user had once joined; (S3, medium) only guard was `NODE_ENV=production`, unset by default → known-password accounts on a public server; (S2) reset not transactional; (S4) year 9999 → 500; (S5) isolation test never asserted `series`. One correction, each RED→GREEN: demo household = demo name AND every membership row ever is a demo email; decide-then-delete in ONE transaction; NO built-in password (random per run unless `SEED_PASSWORD` ≥12); refuse unless `PUBLIC_URL` is loopback (no override); refuse when non-demo users exist unless `--allow-existing-users`; years limited to 2000..2100 (`invalid_period`); `series` asserted with proven sensitivity. Parent re-ran: api 324, domain 314, `test:pg` 21/21, typecheck, lint; ran the three guard scenarios + short-password refusal against compose Postgres with before/after row counts (refusals wrote nothing), allowed run generated a random password, invariants hold (0 negative balances, 0 chores with >1 open task), `hofy-demo-1234` gone from the repo. **Final validation: closed-with-known-issues** — 8 destructive scenarios on a temp Postgres, none deleted or altered a non-demo row; forced mid-delete failure rolled back completely.
- **T14 requirement from T6 verification:** the production image must set `NODE_ENV=production` and exclude `apps/api/src/seed` (otherwise `docker exec … pnpm seed` inherits the production `DATABASE_URL`). Also verify graceful SIGTERM shutdown there.

- 2026-09-19: **T7 done (mobile foundation).** `apps/mobile` = Expo SDK 57.0.24 / RN 0.86.3 / React 19.2.3 / expo-router / Reanimated 4.5, on the workspace's TypeScript 7.0.2 (works; TS 7 removed `baseUrl`, and `types: ["node","react"]` is explicit because the `AppRouter` type graph pulls `apps/api/src` in). pnpm: `nodeLinker: hoisted` + `overrides` pinning react/react-dom/react-native (the API's `@better-auth/expo` peer was pulling RN 0.87 next to 0.86). Metro: one resolver rewrite (`./x.js` → `.ts` for `packages/*`, excluding `node_modules`). Native assess: **high** (hot path `src/lib/auth-client.ts`, 83 paths) → independent verifier → **pass-with-followups**, no high findings, no token/cookie leak. One scoped correction, RED→GREEN: (F1) a native client got `403 INVALID_ORIGIN` on a default self-host — `Config.authTrustedOrigins` now always includes `hofy://` (scheme from `@hofy/domain`), CORS list unchanged; (F2/F8) deep-link parsing is total (no `URIError`), trims before the scheme check, https links are always `source: 'link'`; (F3) text contrast — new tokens `sage800 #5B7035`, `teal700 #367274`, `terracottaDeep #AF4830`, `memberAvatarColors`, `inkFaint`→`inkSoft` for tab labels/placeholders, 54-case contrast suite with no 3:1 relaxation (spec §6 table updated); (F4) tRPC `credentials` include on web / omit on native; (F5) comment; (F6) metro scope. Parent re-ran: domain 314, api 333 (+21 pg skipped), mobile 69, typecheck, lint — all green; parent read the auth-origin diff; gallery `/_design` observed rendering every section at Pixel-7 size (visual polish of mascot/sprigs NOT judged — screenshot too blurry; owner to eyeball).
- **T7 conventions for T8–T12:** provider order fixed in `src/providers/app-providers.tsx` (GestureHandler → SafeArea → Theme → I18next → QueryClient → TRPC); routes stay thin and render a container from `src/features/<feature>/`, replacing `<Placeholder>`; public routes = `PUBLIC_SEGMENTS` in `session-gate.tsx`; `httpBatchLink.headers()` reads the better-auth cookie fresh per request (never cache); `reasonOf(error)` → `t('error.<reason>')`; `en.ts` is the key-space source, `es.ts` typed against it; API chore names (`chore.<catalogKey>`) always go through `translateChoreName(t, name)`; pick a `TextVariant`, never size+weight; pressables go through `PressableScale`; decorative loops check `useMotion().allowsDecorativeMotion`. Gallery: `pnpm --filter @hofy/mobile exec expo start --web --port 8099` → `/_design`.
- **T7 deferred to T8:** session gate renders `null` while the session is pending, with no timeout (black-holed API host → blank screen); redirect to sign-in on tRPC `UNAUTHORIZED` is not wired yet. **Deferred to T9:** no `+native-intent` filter — `hofy://<any route>` opens any in-app route behind the gate. **T14:** `eas.json`; document `hofy://` and `EXPO_PUBLIC_API_URL` in `.env.example`. **Not verifiable here:** haptics, SecureStore persistence, reduce-motion, splash timing, OS deep-link dispatch. RN-web warns that `shadow*` props are deprecated (moving to `boxShadow` affects Android `elevation`; untested, left as is).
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
  **Live web preview against the local API** (seeded Casa Demo, signed in as `luis@hofy.test`, Pixel-7 viewport):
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
  **Live web preview against the local API** (seeded Casa Demo, Pixel-7 viewport, signed in as `luis@hofy.test`
  then `ana@hofy.test`): feed renders the seeded history with day headings (TODAY / YESTERDAY / FRI 18 SEP …),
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
  these" → copied the invite code (`QVG3-8WKU`, "Code copied.") → signed a fresh `tomas-t12@hofy.test` up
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
  the web preview's sign-in fails with "Hofy cannot reach your home server" (CORS). Metro also exhausted
  Windows file handles twice (`EMFILE` on its own cache) and had to be restarted with `--clear`.
- 2026-09-20: **T12 verification policy applied** (T11's was applied and recorded before its commit `97e426a`).
  Native assess (31 untracked files declared): **medium** (`configuration_change` on `.env.example`, the owner's
  unstaged file, not part of T12; 50 paths, 4565 lines). Writer ran on a full-size model → self-verification +
  parent re-run is the required level; no independent verifier by policy. Parent re-ran: mobile 581, typecheck,
  lint — all green; parent read `features/session/sign-out.ts` (unregister token → `signOut` → 
  `forgetPreviousIdentity` → navigate, ref-latched) and the `app-providers.tsx` diff (stored language applied, not
  awaited). Outside `apps/mobile` only `pnpm-lock.yaml` and this ledger changed. The native review lifecycle was
  not started (same `intended_untracked_selection_required` blocker).

- 2026-09-20: **T13 done (Android widget + app-icon quick actions)** — writer self-verification.
  **Approach, and why.** Both libraries are the ones spec §6 names, and both were checked against their
  own current docs before being added: `react-native-android-widget 0.22.1` (peer `expo >=54`, config
  plugin declares the provider/receiver/service — no hand-written Gradle or Kotlin, which is the only
  responsible choice on a machine that cannot compile either) and `expo-quick-actions 6.0.2` (peer
  `expo *`, ships its own `index.web.js` no-op). Installed through `expo install`, then pinned exactly.
  **New link shape, and the one deliberate deviation from the spec.** Spec §6 wanted each widget tile to
  open `hofy://q/<token>?source=widget`. It opens `hofy://log/<choreId>?source=widget` instead. A widget is
  drawn by a headless task with no session, so whatever it draws must have been written down by the app
  first — and a chore's `qrToken` is the unguessable capability printed on furniture (spec §9). A second
  at-rest copy of every favourite's token, in a store the widget can read, buys nothing: `tracking.log`
  by chore id opens the identical success moment in the identical one tap and answers `chore_not_found`
  to anyone who is not an active member of that household (spec §4, **observed** below). So the snapshot
  carries chore ids, translated names and points labels — **no token, no cookie, no push token** — and a
  unit test asserts the stored object has exactly those three keys per chore.
  **New route** `app/log/[choreId].tsx` → `features/logging/chore-log-container.tsx`, the twin of
  `features/scan/qr-log-container.tsx`: one log per visit, the same `LogSuccessSheet`, the same 8 s Undo,
  the same "does not decide whether the chore is real" discipline. `useLogger` gained `logChoreById`
  (name and points come back with the answer, as they do for a sticker).
  **Everything from outside still goes through one door.** `lib/deep-links.ts` gained `buildChoreLogLink`
  and `parseChoreLogLink`, and `lib/native-intent.ts` now returns `qr | chore | default`. The new shape is
  the narrower of the two on every axis: `hofy://` only (a printed sticker has an https twin because it is
  ink on paper; a widget tile does not), exactly `log/<id>`, an id matching `[A-Za-z0-9._~-]{1,128}`, and
  `source=widget` spelled out — without it the link lands on Home. A quick action is read back the same
  way: `resolveShortcutPath` is pure and total, recognises exactly one in-app literal (`/scan`) and hands
  everything else to `resolveNativeIntent`, so a shortcut pinned by an older build can reach nothing this
  build does not already expose.
  **Signed-out resume-once** now covers both doors: `PendingScan` carries a discriminated
  `target: {kind:'token'|'chore'}`, keyed on the *same* strings the attempt store uses
  (`tokenAttemptKey`/`choreAttemptKey`), so "already sent" and "still waiting" stay comparable and the
  10-minute window, the take-once property and the forget-on-identity-change all apply unchanged.
  `attempted-tokens.ts` now records attempt **keys** rather than tokens.
  **Pure modules + Vitest (32 new mobile tests, 581 → 613):** `features/homescreen/widget-snapshot.ts`
  (favourites first then the household's own order, cap 4, ids validated, labels clamped; the reader is
  total and bounded — malformed JSON, a foreign version, an absurd array and a hostile entry all read as
  "nothing to draw", because a throw in a headless task is an Android crash report and nothing else),
  `widget-view-model.ts` (title, 2-per-row tiles, per-tile `OPEN_URI`, accessibility label stating the
  numbers, the empty sentence), `shortcut-items.ts` (build + `resolveShortcutPath` with an 18-entry
  hostile table), `features/logging/chore-log-input.ts` (route params, 12-entry hostile table), plus a
  new widget/quick-action block in `test/native-intent.test.ts` and `test/widget-config.test.ts`, which
  holds `app.config.ts`'s declared widget name to `QUICK_LOG_WIDGET_NAME` (they cannot share a constant —
  Expo loads the config file with no resolver for the app's own source, and importing one fails with
  `Cannot find module`; the drift it prevents is a widget that renders once and never updates again).
  **Platform splits, in the T12 style:** `lib/home-screen.ts` / `lib/home-screen.web.ts` with the shared
  shapes in `lib/home-screen-types.ts`, and `features/homescreen/register-widget.ts` / `.web.ts` for the
  headless-task registration. `package.json`'s `main` moved from `expo-router/entry` to a new
  `index.js` that imports it and then the registration — Android can ask for the widget while the app is
  not running, so a component could never register it in time.
  **Only `pnpm-lock.yaml` moved outside `apps/mobile`** (the two new deps). `.env.example` is untouched.
  Parent-level checks: mobile 613, `pnpm typecheck`, `pnpm lint`, `expo export --platform web`,
  `expo config --type public`, `expo config --type introspect` — all green (`apps/api` and
  `packages/domain` were not touched, so their suites were not re-run).
- **T13 what the generated native config actually carries** (`expo config --type introspect`, which runs
  here; `expo prebuild` was not needed and no Android SDK was involved): `receiver .widget.QuickLog`
  (`exported=false`, label "Hofy — Quick log") with `APPWIDGET_UPDATE` + `dev.hofy.app.WIDGET_CLICK`
  intent filters and `meta-data android.appwidget.provider → @xml/widgetprovider_quicklog`; the
  `com.reactnativeandroidwidget.RNWidgetCollectionService` service; and the launch activity's intent
  filter now carrying **both** `hofy://q` and `hofy://log` (two hosts, never an open `hofy://<anything>`).
  **No shortcut entries appear in the manifest, and that is correct:** `expo-quick-actions` documents that
  static Android shortcuts are unsupported because they cannot carry a complex intent, so the plugin is
  icons-only and Hofy's four are published at runtime by `lib/home-screen.ts`.
- **Live web preview against the local API** (reseeded Casa Demo, Pixel-7 viewport, signed in as
  `luis@hofy.test`): the snapshot writer is **not** platform-gated (only the drawing and the publishing
  are), so the browser runs the real writer — `localStorage['hofy.widgetSnapshot']` held exactly the four
  favourites with translated names and `"10 pts"`-style labels, no token and no credential →
  `/log/<choreId>?source=widget` logged once (balance 805 → 810, DB row `source=widget`), a second visit
  to the same URL added **no** row (the API's duplicate guard) → the same link **without** `?source=widget`
  refused with "Ese acceso directo está desactualizado" and wrote nothing → a chore in a household Luis is
  not in answered "No se ha registrado / Esa tarea ya no existe." and wrote nothing → **signed out** the
  snapshot became `{householdName: null, chores: []}` in the same breath → a widget link opened while
  signed out landed on `/welcome`, and signing in produced **exactly one** log (`source=widget`, 53 → 54)
  → the sticker flow was re-checked for regression from the shared pending store and still logs once with
  `source=qr`. The Household tab's new "En tu pantalla de inicio" section rendered the honest web sentence.
- **T13 decisions where the spec was silent:** a quick-action log is attributed **`widget`**, because
  `LogSource` is `app|qr|link|widget` and a launcher shortcut is a home-screen surface, not a scan or a
  link; adding a `shortcut` source would be a domain + API + database enum change outside T13. The widget
  shows **favourites first, then the household's own `sortOrder`** rather than "most used" — the counts
  exist (`stats.summary`) but cost a second query on every launch, and a widget whose tiles reshuffle by
  themselves defeats the muscle memory that makes it worth having. Tiles carry **name + points on the
  palette's tints, no icon**: a widget is `RemoteViews`, `IconWidget` needs an icon font the app does not
  have, and `phosphor-react-native` components cannot be rendered into a widget tree — the same wall T10's
  printed sticker hit. `updatePeriodMillis` is **not** set (Android's minimum is 30 minutes and it wakes
  the device; nothing here changes on a clock, so the app redraws on every chore-list change instead). The
  widget is 2×2, resizable to 4×2. An **empty** widget still opens the app (`OPEN_APP`), because a tap has
  to do something. The shortcut list is **scanner first**, then three chores, and is **emptied entirely**
  when nobody is signed in — a widget is a piece of somebody else's home screen.
- **T13 for the owner (not guessed):** (1) there is **no `previewImage` for the widget and no shortcut
  icons**, because both want PNG assets that do not exist (`docs/assets-needed.md`); Android falls back to
  rendering the widget itself in the picker and to the app icon in the long-press menu, which is plain but
  not wrong — one line each once the art exists. (2) The widget is **read-only and unauthenticated by
  design**: it never shows balances, streaks or who owes what, only four chore names. If it should show
  the reader's points, that is a different privacy decision (anybody who picks the phone up sees it) and a
  second thing to keep in the snapshot.
- **T13 conventions for T14–T15:** a native-only module is still `lib/x.ts` + `lib/x.web.ts` + a
  dependency-free types file; the entry point is now `apps/mobile/index.js`, so anything that must run
  before the first screen belongs there behind a `.web` twin. Anything arriving from outside the app —
  push payload, widget URL, launcher shortcut — is resolved by a pure total module that can only produce
  paths this build owns (`notification-route.ts`, `native-intent.ts`, `shortcut-items.ts`), and a new
  outside-facing link shape gets a hostile-input table test before it gets a screen.
- **T13 NOT verifiable here (no Android SDK, no device) — owner's device checklist:**
  1. `eas build -p android --profile development` (T14 must add `eas.json`), install, open Hofy once and
     sign in so the snapshot is written.
  2. Long-press the launcher icon → four entries: **Scan a sticker**, then the three favourites with their
     points as subtitles. Tap the scanner → camera screen. Tap a chore → success sheet, points added once,
     Undo offered. Kill the app first and repeat, to exercise the cold-start `QuickActions.initial` path.
  3. Add the widget from the launcher's widget picker ("Hofy — Quick log"): it should draw the household
     name and four tinted tiles. Resize it wide (4×2) and confirm it redraws.
  4. Tap a tile → the app opens straight on the success moment, points move, the feed entry says
     **"From the widget"** (`source: widget`). Tap the same tile twice within a minute → one log.
  5. Change a favourite in the app (star/unstar a chore, rename one) → the widget's tiles follow **without**
     reopening it.
  6. Sign out → the widget must fall back to "Open Hofy to pick your chores." and the long-press menu must
     lose its chore entries. This is the privacy check: another person picking up the phone must not see
     the household's chores.
  7. Sign out, then tap a widget tile → sign-in screen → sign in → **exactly one** log, then check the feed
     for a single entry. Repeat but wait 10 minutes before signing in: the tile must be dropped, not logged.
  8. Reboot the phone and tap a tile before opening the app, so the headless task renders from cold.
  9. Tap a tile for a chore that has since been archived, or while signed in as somebody who has left that
     household → a kind refusal, no log.
  10. TalkBack over the widget: each tile should read "\<chore name\>, \<n\> pts".

- 2026-09-20: **T14 done (hosting + docs)** — writer self-verification.
  **New files:** `apps/api/Dockerfile`, root `.dockerignore`, `docker-compose.prod.yml`,
  `apps/mobile/eas.json`, `docs/self-hosting.md`, `docs/building-mobile.md`,
  `docs/assets-needed.md`, `docs/roadmap.md`. **Rewritten:** `README.md`. **Touched:**
  `apps/mobile/app.config.ts` (reads `EAS_PROJECT_ID` → `extra.eas.projectId` and `EXPO_OWNER` →
  `owner`, both omitted when unset — no real id committed), `apps/api/package.json` (`tsx` moved
  to `dependencies`), `docker-compose.yml` (header comment only), `pnpm-lock.yaml`.
  **`.env.example` was NOT touched** — it is the owner's denied file; the lines it should carry are
  listed under "T14 for the owner" below.
  **Loader, not a build step, and why.** The image runs `node --import tsx src/index.ts`.
  Compiling would mean compiling `packages/domain` too — it publishes `./src/index.ts` as its only
  entry point and Metro resolves that same entry — so a second export surface would have to be
  agreed by the mobile app as well. The loader ships exactly the code the test suite runs. That
  makes `tsx` a runtime dependency of `@hofy/api`, which is why it moved out of `devDependencies`.
  **The image's real problem was `@better-auth/expo`.** A first working image was **1.28 GB**:
  pnpm installs *optional* peers by default, and the API's production dependency on
  `@better-auth/expo` (its server half, `src/auth/auth.ts`) drags in `expo`, `react-native`,
  `expo-constants`, `expo-linking` and `expo-secure-store` — 790 MB of Expo, Hermes and React
  Native in an image that loads none of it. Two things had to be true at once, and neither
  `--filter` nor `pnpm deploy` gave both: pnpm's **frozen-lockfile install ignores `--filter` for
  the virtual store** (measured: `--filter @hofy/api... --prod` still installed 762 packages, and
  a workspace pruned to api+domain still installed 696), while `pnpm deploy --legacy` prunes
  correctly but **refuses to read the lockfile at all** and non-legacy deploy demands
  `inject-workspace-packages=true` in the repo's own config. The recipe that works, entirely inside
  the build: leave `apps/mobile` out of the context so `apps/*` resolves to the API alone, append
  `auto-install-peers=false` to a build-local `.npmrc`, `pnpm install --lockfile-only
  --prefer-offline` to re-derive a lockfile for **that** workspace (every specifier unchanged, so
  the committed resolutions are reused), then `pnpm install --frozen-lockfile --prod` against it.
  **55 packages, 65 MB of `node_modules`, 327 MB image.**
  **Compose.** `docker-compose.prod.yml` is a separate file under its own project name
  (`name: hofy-prod`) rather than a profile: `docker-compose.yml` already owns the project `hofy`,
  and two files sharing a project would fight over the same `db` container and volume. Both stacks
  were observed running side by side (`hofy-db-1` and `hofy-prod-db-1`). `BETTER_AUTH_SECRET` and
  `POSTGRES_PASSWORD` use `${VAR:?message}` — no default, and `config` refuses before anything
  starts. The db publishes no port; the API publishes `${API_BIND:-127.0.0.1}:${API_PORT:-3000}`.
  **Observed evidence (all foreground, this machine):**
  - `docker compose -f docker-compose.prod.yml config` — nothing set → exit 1, "required variable
    POSTGRES_PASSWORD is missing a value"; `POSTGRES_PASSWORD` only → exit 1, "required variable
    BETTER_AUTH_SECRET is missing a value"; both set → exit 0, full config.
  - `up --build -d` → `api` and `db` both `healthy`. `curl /health` → **HTTP 200**
    `{"status":"ok","version":"0.1.0"}`. Real sign-up over HTTP (`POST /api/auth/sign-up/email`)
    → **HTTP 200** with a session token and a user row.
  - Migrations: `drizzle.__drizzle_migrations` holds 2 rows after first boot; after a `down`, a
    full rebuild and a fresh `up`, the same 2 rows with the **same `created_at`** — the second boot
    applied nothing. 12 tables present.
  - Inside the image: `NODE_ENV=production`, `uid=1000(node)`, PID 1 is
    `node --import tsx src/index.ts`, `/app/apps` holds only `api`, `apps/api/src/seed` is absent
    (the build `test`s for it and would fail), `apps/mobile` is absent, and `vitest`,
    `drizzle-kit`, `typescript`, `@electric-sql/pglite`, `expo` and `react-native` are all absent
    from `node_modules`. `/app` = 72.7 MB; **image = 327 MB**.
  - **SIGTERM — the T5 gap, now closed.** `docker compose stop api` → **exit code 0 in 515 ms**
    (Docker's grace period is 30 s; nothing was killed). Repeated with three idle keep-alive
    sockets held open from the host → **exit code 0 in 507 ms**. The listener closes, the scheduler
    stops and the pool drains. **The API prints no shutdown log line at all** — recorded as known
    issue 10 below, because a hang that ends in SIGKILL would look identical in the log.
  - Volume: the two accounts created before `down` were still there after the rebuild and
    `up` (`t14@hofy.test`, `t14b@hofy.test`).
  - Backup round trip, verified: `exec -T db pg_dump -U hofy -Fc hofy` → 31 990 bytes, restored
    into a fresh `hofy_restore_test` with `pg_restore --no-owner`, both users present, test
    database dropped.
  - `pnpm typecheck`, `pnpm lint` (exit 0; one pre-existing Biome deprecation *info* about
    `linter.rules.recommended` in `biome.json`), `pnpm --filter @hofy/api test` (339 passed,
    21 skipped), `pnpm --filter @hofy/mobile test` (613 passed), `pnpm --filter @hofy/domain test`
    (314 passed), `pnpm --filter @hofy/mobile exec expo config --type public` (exit 0, with and
    without `EAS_PROJECT_ID`/`EXPO_OWNER` — set, they surface as `extra.eas.projectId` and
    `owner`; unset, both keys are absent).
  - `docker compose up -d db` (the ledger's resume recipe) still starts `hofy-db-1` on
    `0.0.0.0:5432`, untouched.
  - **Teardown:** the `hofy-prod` stack was brought down and its volume
    (`hofy-prod_hofy-db-data`, throwaway test data only) **removed**; the development `db` was left
    as it was found. The `hofy-prod-api:latest` image built by Compose was **kept** — no extra tag
    was created.
  **One defect found while containerising, in the repository rather than the API.** The committed
  `pnpm-lock.yaml` was **out of date with `apps/mobile/package.json`**: T13 pinned
  `expo-quick-actions` and `react-native-android-widget` to exact versions without re-locking, so
  `pnpm install --frozen-lockfile` — every CI and every Docker build — refused with
  `ERR_PNPM_OUTDATED_LOCKFILE` (reproduced against `git show HEAD:pnpm-lock.yaml`). Regenerating
  the lockfile fixed it. **No package and no resolved version moved** — 864 `integrity` hashes
  before and after, identical — but the regeneration was not a pure no-op: it swapped which
  importer gets which peer context for `@better-auth/expo`, so `apps/api` now resolves it against
  `@better-auth/utils@0.5.0` and `apps/mobile` against `0.4.2`, where the committed lockfile had
  them the other way round. Both contexts already existed in the lockfile; pnpm's peer-resolution
  order is simply not stable across runs. No behaviour change was needed anywhere in `apps/api` or
  `packages/domain`, so nothing was written test-first.
  **T14 decisions where the spec was silent:** `POSTGRES_PASSWORD` has no default either, because
  a database is still a database; the API publishes on loopback by default because the expected
  shape is a reverse proxy on the same host; the `development` EAS profile keeps
  `developmentClient: true` and the docs say plainly that it needs `expo-dev-client` (not a
  dependency here) — `preview` is named as the profile the T13 device checklist should be walked
  with, because it needs nothing extra; `eas.json` carries obvious placeholder URLs
  (`http://10.0.2.2:3000` for the emulator, `https://hofy.change-me.example` for production) rather
  than something that would silently half-work; `cli.appVersionSource` is `local`, so the version
  in `app.config.ts` is the version, with no EAS account state involved.
- **T14 for the owner — the exact `.env.example` lines.** The file is denied to agents and stays
  the owner's unstaged change; `docs/self-hosting.md` § "Environment reference" carries the same
  content as a table generated from `apps/api/src/platform/config.ts`. Lines to add:

  ```dotenv
  # --- API (apps/api) -------------------------------------------------------
  # Required. Compose builds this from POSTGRES_PASSWORD; set it by hand for `pnpm dev:api`.
  DATABASE_URL=postgres://hofy:hofy@localhost:54329/hofy
  # Required. At least 32 characters: `openssl rand -base64 32`.
  # NODE_ENV=production refuses the known placeholders (change-me, your-secret, secret, changeit).
  BETTER_AUTH_SECRET=
  # The address people and phones actually reach the API at. QR sticker payloads are built from it,
  # so set it before printing anything. `docker-compose.prod.yml` REQUIRES it (no default).
  PUBLIC_URL=http://localhost:3000
  # Extra browser origins for CORS, comma separated, exact (a `*` entry is refused at boot).
  # The Expo web preview needs this one:
  TRUSTED_ORIGINS=http://localhost:8099
  PORT=3000
  # development | test | production
  NODE_ENV=development
  # `true` only behind exactly one reverse proxy that appends to X-Forwarded-For. Literally true/false.
  TRUST_PROXY=false
  # Optional: only if your Expo account requires an access token for push.
  EXPO_ACCESS_TOKEN=

  # --- Production compose (docker-compose.prod.yml) -------------------------
  # Required by compose, no default. MUST be URL-safe: it is pasted into DATABASE_URL and `pg`
  # parses that with new URL(), so a `/` from base64 kills the API with ERR_INVALID_URL.
  # Use `openssl rand -hex 24`, never `-base64`. Read only when the volume is first created.
  POSTGRES_PASSWORD=
  # Host interface and port the API is published on.
  API_BIND=127.0.0.1
  API_PORT=3000

  # --- Demo seed (development only; absent from the production image) --------
  # At least 12 characters. Unset, the seed generates one and prints it once.
  SEED_PASSWORD=

  # --- Mobile (apps/mobile) -------------------------------------------------
  # Inlined by Metro AT BUILD TIME. The app's deep-link scheme is `hofy://`:
  #   hofy://q/<token>                     a printed QR sticker
  #   hofy://log/<choreId>?source=widget   a widget tile or launcher shortcut
  EXPO_PUBLIC_API_URL=http://localhost:3000
  # From `eas init`. Push needs it: without it getExpoPushTokenAsync has no project and
  # fetchPushToken answers null. Never commit a real id.
  EAS_PROJECT_ID=
  # The EAS account or organisation that owns the project.
  EXPO_OWNER=
  ```

- 2026-09-20: **T14 verification + one scoped correction.** Independent verifier → **fail**, one
  CONFIRMED high finding and seven follow-ups (V1–V8). All eight addressed in a single round; this
  is the final round for T14 by the amended policy.
  - **V1 (high, CONFIRMED) — fixed.** The quick start generated `POSTGRES_PASSWORD` with
    `openssl rand -base64 24`, Compose pasted it raw into `DATABASE_URL`, and `pg` parses that with
    `new URL()`. **Reproduced first:** with `POSTGRES_PASSWORD=ab/cd+ef…` the container went to
    `Restarting (1)` with `TypeError: Invalid URL` … `at parse (pg-connection-string/index.js:30)`
    … `at applyMigrations (…/migrate.ts:28)`, `code: 'ERR_INVALID_URL'`. Then reproduced the second
    half: switching `.env` to a hex password **without removing the volume** fails differently —
    `auth_failed`, because Postgres only reads `POSTGRES_PASSWORD` when the volume is initialised.
    Fixed to `openssl rand -hex 24` in `README.md`, `docs/self-hosting.md`, the
    `docker-compose.prod.yml` header and the `.env.example` owner block; both `${…:?}` messages now
    say "URL-safe … `-hex 24`"; `docs/self-hosting.md` gained a paragraph on why (base64's alphabet
    contains `/` and `+`) and two troubleshooting entries — fresh install → `down -v`, existing
    data → `ALTER ROLE hofy WITH PASSWORD …`. **After:** the hex flow boots both services healthy,
    `/health` 200, sign-up 200.
  - **V2 (medium, PLAUSIBLE) — fixed.** Checked against the EAS CLI's own source via context7.
    Confirmed: a build's env is `{...serverEnvVars, ...buildProfile.env}` (`eas-cli`'s
    `evaluateConfigWithEnvVarsAsync.ts`) — the shell is not in it — while a `--local` build merges
    `process.env` on top (`build/local.ts`). So the old "override per build" shell command would
    have been silently ignored by a cloud build. `docs/building-mobile.md` now has a "How variables
    actually reach a build" section stating the three consequences, including that **`eas.json`'s
    `env` overrides EAS server variables**, so `eas env:create EXPO_PUBLIC_API_URL` would be
    ignored while the profile sets it, and that `EAS_PROJECT_ID`/`EXPO_OWNER` are *not* in any
    `env` block and therefore are the right things to put on the server. `eas.json` gained an
    explicit `environment` per profile (the field EAS reads; otherwise it is inferred from
    `distribution`/`developmentClient`). **No `app.config.ts` fallback was added** — the docs
    confirm no standard variable name for a dynamic config, so one would have been invented. The
    page now states plainly that **no `eas` command on it has been run here**.
  - **V3 (low, CONFIRMED) — fixed.** `README.md`'s seed command now carries `DATABASE_URL`,
    `BETTER_AUTH_SECRET`, `PUBLIC_URL` and `SEED_PASSWORD`, and links to `docs/self-hosting.md`.
  - **V4 (low, CONFIRMED) — fixed.** `apps/api/src/seed` moved into `.dockerignore`, so it never
    enters the build context; the `RUN rm -rf` is gone and the `test ! -e` assertion stays (it now
    guards the exclusion rather than the deletion). **Verified by layer inspection**, not by `ls`:
    `docker save` → 11 layer tars scanned → **0 hits** for `apps/api/src/seed` or `apps/mobile/`,
    with the same scan finding `app/apps/api/src/index.ts` to prove it was not a false negative.
  - **V5 (low, CONFIRMED) — fixed.** The deps stage keeps the committed lockfile as
    `/committed-pnpm-lock.yaml` and, after the `--lockfile-only` pass, asserts that every
    `sha512-…` integrity in the derived lockfile is present in the committed one (subset, not
    equality — pruning the mobile importer is the point). **Shown failing:** with
    `hono` tampered to `4.13.7` the build stopped at that step, exit 1, naming the unpinned
    integrity. **Shown passing** on the real tree: `lockfile guard: 200 integrities, every one
    pinned by the committed lockfile`. Base images were **not** pinned to digests: floating
    `node:22-alpine` / `postgres:17-alpine` keep picking up security patches, which is the right
    default for a machine in somebody's house. Documented as an explicit trade-off in
    `docs/self-hosting.md` § "How reproducible a rebuild is", with the two digests actually pulled
    here and an instruction to verify them rather than trust the document.
  - **V6 (low, CONFIRMED) — fixed.** "no resolved version moved" was true about packages (864
    integrity hashes, unchanged) but hid that the regeneration swapped the `@better-auth/expo` peer
    context between `apps/api` and `apps/mobile` (`@better-auth/utils` 0.5.0 ↔ 0.4.2). The T14
    entry above now says so.
  - **V7 (low, CONFIRMED) — fixed.** `TRUST_PROXY=false` now carries the Docker note: the peer
    address is the bridge gateway, so every client through a published port shares one rate-limit
    bucket — safe, but one person hitting a limit blocks everybody. Nits: the `TRUST_PROXY` row no
    longer claims "literally true/false" (`config.ts:47` trims and lowercases, so `" TRUE "` is
    accepted, while `1`/`yes`/`on` still fail); the troubleshooting entry no longer says the
    config error prints "nothing else" — Node's stack trace follows it.
  - **V8 (low, PLAUSIBLE) — fixed.** The compose header no longer says `cp .env.example .env` (it
    would carry the development `TRUSTED_ORIGINS=http://localhost:8099` into production); it lists
    the four variables to write instead and says explicitly not to copy that file. **`PUBLIC_URL`
    is now required** in `docker-compose.prod.yml` (`${PUBLIC_URL:?…}`), on the recommendation in
    the finding: a wrong value is printed into every QR sticker and is only discovered after the
    stickers are on the furniture. `docs/self-hosting.md` gained a "`PUBLIC_URL` is printed on your
    furniture" section with a table for the try-it-out / LAN / reverse-proxy cases, and the LAN
    path now says to set `API_BIND=0.0.0.0` **and** a matching `PUBLIC_URL`.
  - **Verification, observed:** `config` — nothing set → exit 1 naming `POSTGRES_PASSWORD`; with
    the password only → exit 1 naming `BETTER_AUTH_SECRET`; with password + secret → exit 1 naming
    `PUBLIC_URL`; all three → exit 0. (Compose evaluates a service's keys alphabetically, so
    `BETTER_AUTH_SECRET` is reported before `PUBLIC_URL`; each was confirmed individually.)
    `up --build -d` → both `healthy`; `/health` **HTTP 200**; sign-up **HTTP 200**; image **326 MB**;
    `NODE_ENV=production`, user `node`, `/app/apps` = `api` only, seed absent.
    `pnpm install --frozen-lockfile` **exit 0** (the T14 regression stays closed),
    `pnpm typecheck` exit 0, `pnpm lint` exit 0 (same pre-existing Biome *info*),
    `pnpm --filter @hofy/api test` **339 passed / 21 skipped**,
    `expo config --type public` exit 0. Teardown: `down -v` removed the throwaway
    `hofy-prod_hofy-db-data`; the development `db` volume was not touched; the throwaway
    `hofy-guard-test` image built for the V5 demonstration was removed.
  - **No API or domain source changed in this round**, so nothing was written test-first; every fix
    is configuration or documentation.

- 2026-09-20: **T15 verification + one scoped correction.** Independent verifier → **pass-with-followups**:
  all **7 acceptance criteria met** against the production container at `6ab0887`. Automated evidence from
  that pass: domain 314, api 339 (+ real-Postgres `test:pg` 21/21), mobile 613, `pnpm typecheck`,
  `pnpm lint`, `pnpm install --frozen-lockfile`, `expo export --platform web`, and the documented
  clean-clone quick start — all green. Four findings (W1 medium, W2 medium, W3 low, W4 low), all
  addressed in this one round.
  - **W1 (medium, CONFIRMED — docs contradicted the code) — fixed.** `docs/self-hosting.md`,
    `docs/building-mobile.md` and `docker-compose.prod.yml` all said push "works without"
    `EXPO_ACCESS_TOKEN`, while `notifications/infra/push-sender.ts:19` picks the **console** sender
    whenever the token is unset (spec §5) — so a self-hoster following the docs got log-only push and no
    warning. All three now say the token is the switch that turns delivery on, and that without it every
    notification is composed and written to the API log as a `[push] …` line and never reaches a phone.
    `docs/self-hosting.md` gained a "Push notifications" section (a two-row table of the two modes, and
    the `grep 'Push sender:'` command) and a "No notifications arrive on any phone" troubleshooting entry
    that separates the API half from the app half (an app built with no `EAS_PROJECT_ID` never registers
    a device either). **The API now says which sender it has at boot**, test-first: new pure
    `pushDeliveryNotice(accessToken)` beside `createPushSender`, RED (`pushDeliveryNotice is not a
    function`) → GREEN, two tests (says `console` + `EXPO_ACCESS_TOKEN` + `[push]`, or says `expo` and
    never repeats the token; one line either way); `src/index.ts` prints it once before the listener.
    **Observed live**, same environment, twice: unset → `Push sender: console — EXPO_ACCESS_TOKEN is not
    set, so notifications are only written to this log as `[push] …` lines and never reach a phone.`;
    set → `Push sender: expo — EXPO_ACCESS_TOKEN is set, so notifications are delivered to devices
    through Expo.` **No `PUSH_DELIVERY` setting was added** — that is the owner's decision, written up
    below and in `docs/roadmap.md` § "Waiting on an owner decision / Notifications".
  - **W2 (medium, CONFIRMED defect) — fixed, test-first.** `features/session/gate-state.ts` read *any*
    auth failure below 500 as "signed out". better-auth limits `/get-session` per address and path
    (`auth/auth.ts`, 60 req/60 s), and behind Docker every client shares the bridge gateway's address, so
    a busy minute answers **429** → a cold start landed on `/welcome` and wiped `activeHouseholdId` while
    the session row was still valid. RED first (3 failing cases: 429 → `signed-out`, and
    `stepIdentity` forgetting on it) → GREEN: only **401/403** mean signed out; every other status, and a
    failure carrying no status at all, resolves to `unreachable` (the retry path), so identity is never
    forgotten on it. `authErrorKey` is no longer consulted here — the status rule is the whole rule.
    **The other two paths in this class were checked and are clean:** the tRPC `UNAUTHORIZED` handler
    fires only on `data.code === 'UNAUTHORIZED'` (`lib/trpc.ts:43-47`) and the API maps rate limiting to
    `TOO_MANY_REQUESTS`, never `UNAUTHORIZED` (`platform/errors.ts`), so a 429 cannot reach
    `forgetPreviousIdentity`; `sign-out.ts` is a deliberate user action and is unaffected.
    **The limiter was also widened**, because better-auth's `customRules` are keyed by exact path
    (verified in its own 1.7.5 source, `api/rate-limiter/index.mjs`) and the change is API-testable:
    new `'/get-session': { window: 60, max: SESSION_CHECK_MAX_REQUESTS = 600 }`. Reading a session is not
    a brute-forceable door — the caller's own signed cookie is either valid or not, nothing to enumerate
    — so the ceiling only has to stop a looping client. New `test/auth/session-rate-limit.test.ts`, RED
    first against the default rule (the 61st check was refused) → GREEN: 600 answered then the 601st is
    429, and a second test proves the credential doors stayed narrow (11 sign-in attempts still hit 429).
  - **W3 (low, CONFIRMED on web) — fixed.** `ui/molecules/switch-row.tsx` had `role="switch"`, no press
    handler, and the only working control was the inner `Switch`, hidden from screen readers. The root
    cause was wider than the row: **react-native-web 0.21 does not read `accessibilityState` at all**
    (only `TouchableWithoutFeedback` and `isDisabled` touch it in its whole `dist`), so *every*
    `accessibilityState={{ selected }}` / `{ checked }` in the app produced **no** DOM attribute —
    chips, chore tiles, tabs and the profile colour swatches included. New pure
    `src/ui/a11y-state.ts` maps one `ToggleState` to both worlds, by role: `switch`/`checkbox`/`radio` →
    `aria-checked`, `tab` → `aria-selected`, everything else (our toggle buttons) → `aria-pressed`,
    plus `aria-disabled`/`aria-busy` and the native `accessibilityState`. 9 tests (`test/a11y-state.test.ts`).
    `PressableScale` spreads it, which fixes `option-chips.tsx` → `Chip`, the pick-chores tiles →
    `IconTile`, `tab-bar.tsx` and `profile-view.tsx` in one place. `SwitchRow` is now a `PressableScale`
    with the switch role, the checked/disabled state and the press handler on the **row**; the inner
    `Switch` became a picture — `pointerEvents: 'none'` in the style so the tap belongs to the row, and on
    web `disabled` so it is not a tab stop (with `activeThumbColor`, a react-native-web-only prop, so
    react-native-web keeps the thumb colour it greys by default). It also needed `aria-hidden`: the same
    0.21 change means `importantForAccessibility="no-hide-descendants"` no longer reaches the DOM, and
    without it the row was announced twice, the second time as an unlabelled `input[role=switch]` — found
    **in the browser**, not by a test. **Observed in the DOM** (Pixel-7 web preview, `/settings/notifications`):
    the four rows are `div[role=switch][tabindex=0]` with `aria-checked`, the inner inputs are `disabled`
    and inside `aria-hidden="true"`; a click flipped `true → false` with **exactly one**
    `notifications.setPrefs` call, and **Enter** on the focused row flipped it back with exactly one call.
    Pick-chores showed 24 tiles carrying `aria-pressed`, flipping `false → true` on tap ("13 chosen"); the
    profile swatches carry `aria-checked` and the language chips `aria-pressed`.
  - **W4 (low, CONFIRMED copy) — fixed.** `stats.totalLogs` / `stats.activeDays` had no singular
    ("1 chores logged", "1 days with something on them"). Both locales now carry i18next `_one`/`_other`
    pairs for the **twelve** counted sentences where one is reachable and the sentence moves in at least
    one language: `stats.totalLogs`, `stats.totalPoints`, `stats.activeDays`, `stats.memberLogs`,
    `stats.memberPasses`, `stats.streakEntry`, `points.earnedLabel`, `points.spentLabel`,
    `home.overdueCount`, `activity.kudosCount`, `onboarding.pickChoresCount`, `stickers.selectedCount`.
    Six of those are invariant in English and wrong only in Spanish ("1 elegidas", "1 han dado las
    gracias", "1 lleva esperando"), which is exactly why the pair lives in both files. Every call site
    already passed `count` — none needed changing. New `test/plurals.test.ts` renders the real resources
    at 0/1/2 in both languages (4 tests, including a sweep asserting every pair exists in both files and
    interpolates). **Deliberately not touched:** the `pts` family (`common.points`, `chores.points`,
    `household.memberPoints`, `stats.memberEffort`, `activity.passCost`) — `en.ts:26` records the earlier
    decision that the abbreviation reads the same in both languages; the fixed-constant hints (password
    length 8, name length 60) where 1 is unreachable; and the sentences already guarded by an explicit
    branch at the call site (`whenDays`/`whenYesterday`, `dueInDays`/`dueTomorrow`, `lastDoneDays`,
    `archivedDays`, `repeatInterval`/`repeatDaily`, `household.memberCount`/`memberCountOne`,
    `stickers.sheetsMany`/`sheetsOne`). **Observed live** in the preview with exactly one log:
    English stats read "1 chore logged · 10 points earned · 1 day with something on it"; after switching
    the app to Español, "1 tarea registrada · 10 puntos ganados · 1 día con algo hecho".
  - **Plural rules on a device, checked rather than assumed:** i18next 26 asks `Intl.PluralRules` and,
    when the runtime has none, falls back to `count === 1 ? 'one' : 'other'`
    (`dummyRule`, `i18next/dist/cjs/i18next.js:1062`) — which *is* the English and Spanish rule, so these
    sentences survive a Hermes build with a partial Intl. The stale comment in `en.ts` claiming the app
    "configures no plural rules" was corrected where it sat (`stickers.sheetsOne`).
  - **Verification, observed on the final tree:** `pnpm --filter @hofy/api test` **343 passed / 21
    skipped** (was 339/21), `pnpm --filter @hofy/mobile test` **629 passed** (was 613),
    `pnpm --filter @hofy/domain test` **314 passed**, `pnpm typecheck` exit 0, `pnpm lint` exit 0 (same
    pre-existing Biome *info* about `linter.rules.recommended`), `expo export --platform web` exit 0
    (throwaway output directory, removed). No manifest changed, so the lockfile is untouched.
    Live checks ran against the development stack (`docker compose up -d db`, API with
    `TRUSTED_ORIGINS=http://localhost:8099`, Metro on 8099 — which hit the known Windows `EMFILE` on its
    own cache once and needed the documented cache delete + `--clear`).
    **W2 end to end:** signed up `tere-t15@hofy.test`, created "Casa T15", picked chores, logged one
    chore (balance 10) → fired 650 `/get-session` requests from the page (578 answered, 72 refused with
    429) → **cold reload landed on `/` with the unreachable overlay** ("No se puede llegar a tu casa …
    Reintentar"), **not** `/welcome`, and `hofy.household` still held its `activeHouseholdId` → once the
    window passed the app came back on its own to Home as Tere T15 with the same household and 10 points
    → then the session row was deleted in Postgres and a reload ended at **`/welcome`** with
    `activeHouseholdId: null`, so a genuinely revoked session is still noticed.
    **Teardown:** the verification account and its household were deleted from the development database,
    Metro and the API were stopped, and the `db` container was stopped again (it was not running when
    this task started).
  - **New owner question (recorded, not decided):** should push delivery be its **own** setting —
    an explicit `PUSH_DELIVERY=expo|console` — rather than being inferred from the presence of
    `EXPO_ACCESS_TOKEN`? It would let a self-hoster say "log only, on purpose", and would let the API
    refuse to start when `expo` is asked for with no token instead of going quiet. Written up in
    `docs/roadmap.md`; this makes **nine** open owner questions.
  - **Still not verifiable here** (the standing list, unchanged by this round — no Android SDK, no
    macOS, no device, no Expo account): real push delivery and the Expo token round trip, the OS
    permission dialog, a notification tap, the Android widget and the launcher shortcuts (T13's device
    checklist), printing a sticker sheet, native `react-native-svg` rendering, haptics, reduce-motion,
    SecureStore cookie replay, Android hardware back, OS deep-link dispatch, and `eas build` (which
    needs an Expo account and was not run — said plainly rather than claimed).
  - **One accessibility limitation recorded, not fixed:** on the web build **Space** does not activate the
    switch rows, only **Enter**. react-native-web's `PressResponder.isValidKeyPress` accepts Space only
    when the element's role is `button` (`dist/modules/usePressEvents/PressResponder.js:66-72`), and the
    rows are `role="switch"` on purpose. Observed: Space on a focused row → no toggle, no network call.
    Fixing it means either an `onKeyDown` pass-through on `PressableScale` or giving up the switch role;
    neither belongs in a scoped correction.

## Known issues (recorded, deliberately NOT fixed — no further correction round)

1. **Low.** `tracking/application/undo-log.ts:156-158` rewinds a rotation cursor that an assignment edit already reset. Sequence: log → edit to one-off → edit back to rotate → undo ⇒ first task open for member 0 with cursor 0; that member can get two turns in a row.
2. **Low.** `platform/client-ip.ts:62-69` skips empty trailing XFF entries, so `"6.6.6.6,"` resolves to `6.6.6.6` under `TRUST_PROXY=true`. Unreachable behind a proxy that appends its own entry. Fix: fall back to the socket address when the last segment is empty.
3. **Low.** `schedule/application/pass-task.ts:46` discards the re-read membership: a pass parked behind `removeMember` succeeds after the removal commits, so a just-removed member can spend points and hand their task on. Fix: check `leftAt` on the locked row.
4. **Low, plausible.** Join failure limiters are in-memory (reset on restart, check-then-record not atomic); one attacker with ≥10 IPv4 addresses or 30 accounts can exhaust the 300-failure global budget and block joins for 10 minutes. Two proxy hops collapse all clients into one bucket (one trusted hop supported). Clock skew between API instances could misorder "latest log". Roadmap: shared limiter store, DB `now()` ordering.
5. Households created before the 8-character invite-code change would be unjoinable until regenerated — no such data exists yet.

6. **Low (seed, dev-only).** `seed/demo-store.ts:93-96,120-133`: a pre-existing account on a demo email (`ana@hofy.test`, reserved `.test` TLD) with no membership is deleted by `--reset`; if that person solo-owns a household they named "Casa Demo" it is deleted too.
7. **Low (seed).** Reset's decision reads (`demo-store.ts:90-112`) run outside the delete transaction (`:122`): a real user joining Casa Demo in that millisecond gap loses their membership/log/points (account survives). Loopback dev databases only.
8. **Low (seed).** Once any outsider has ever been in the seeded Casa Demo, `--reset` refuses permanently with a misleading message and a plain seed fails on "User already exists" — manual cleanup needed, no data lost.
9. **Low, plausible (seed).** `seed/cli.ts:55` applies migrations before `assertOnlyDemoUsers`, so a refused database can still receive DDL.
10. **Low (observability, found in T14).** `src/index.ts`'s `shutdown` prints nothing. SIGTERM *is* honoured (exit 0 in ~0.5 s in the container, with idle keep-alive sockets open), but a shutdown that hung and was SIGKILLed after the grace period would leave an identical log. Fix: one line on entry and one after the pool closes, plus a forced-exit timer.
11. **Low (accessibility, web only, found in T15).** A `SwitchRow` is activated by **Enter** but not by **Space**: react-native-web's `PressResponder.isValidKeyPress` accepts Space only for `role="button"`, and the row is `role="switch"` on purpose. Click, Enter and every screen-reader state (`aria-checked`, `aria-disabled`) work. Fix: pass `onKeyDown` through `PressableScale` for the two space-like keys.
12. **Nit (accessibility, native, found by T15's targeted validation — not run on a device).** `ui/a11y-state.ts:65-66` with React Native's `Pressable`: the colour swatches in `profile-view.tsx:166` (role radio, `selected`) now report both `checked` and `selected`, which a screen reader may announce twice. Fix: pass `checked` at that call site, or emit `aria-*` only on web.
13. **Nit (i18n).** Where `Intl.PluralRules` exists, Spanish has a `many` category: a count that is an exact multiple of 1,000,000 falls back to the English sentence. Fix: add `_many` keys to `es.ts`.
14. **Low, plausible (pre-existing, not part of any candidate).** A 200 HTML body on `get-session` (captive portal) may be read as session data, so the gate treats the caller as signed in; it still ends on the retry screen because `households.list` fails.

- 2026-09-20: **T15 correction — verification policy applied.** Native assess: **high** (`hot_path` `apps/api/src/auth/auth.ts`, `process_boundary` `docker-compose.prod.yml`; 20 paths, 944 lines) → targeted read-only validation → **closed-with-followups**: W1–W4 closed, no blocking regression. Decisive evidence: better-auth's limiter matches paths exactly, so only `/get-session` widened (first refused request measured on the PGlite harness: `/get-session` 601, `/sign-in/email` 11, `/sign-up/email` 11, `/change-password` 4, `/request-password-reset` 4); the new limiter test fails when the rule is removed; no fail-open in the gate (`unreachable` always covers the app; `forgetPreviousIdentity` still reached from the gate transition, tRPC `UNAUTHORIZED` and `sign-out.ts`); the boot log line is built from constant strings; all 12 plural pairs exist in both locales. Parent re-ran: api 343 (+21 pg skipped), mobile 629, typecheck, lint — all green. Leftovers recorded as known issues 11–14; no further round.

## Verification policy (amended 2026-09-19)

One scoped correction per candidate. A second round is allowed only for CONFIRMED regressions or CONFIRMED unclosed findings that come with a prescribed fix. Never a third: what remains is recorded under "Known issues".

## Next step

**Every task T1–T15 is done and committed on `main`** (T10 `b8d3ee9`, T11 `97e426a`, T12 `5b02965`,
T13 `7029003`, T14 `6ab0887`, T15 correction `f061539`). Nothing is pushed; push and release stay a human
decision under ordinary repository policy.

**Native RDD lifecycle — NOT run, owner decision pending (2026-09-20).** With the deliverable committed, the
selectorless preflight (`review status … --next-transition`) offers exactly one candidate: `current-changes`
= **`.env.example` alone** — the owner's unstaged file, which agents are denied. START was not executed: it
would freeze and hand a reviewer that file, and it would not review the MVP. The preflight offers no
base-ref/commit-range START for the committed history, and the contract forbids rebuilding its tokens. Every
task candidate instead went through the ledger's fallback (native `assess` tier → independent verifier on
`high` → one scoped correction → targeted validation). Exits for the owner: commit or discard
`.env.example` and decide whether a range review of `b67f97a..HEAD` is wanted, or disable receipt-driven
development for this clone.

**What T15's end-to-end walkthrough covered (kept for the record):**
1. **The documented quick start, exactly as written**, from a clean clone: `.env` with two generated
   secrets → `docker compose -f docker-compose.prod.yml up --build -d` → `/health` 200. T14 verified
   it from *this* working tree, not from a fresh clone.
2. **The mobile app against the production container**, not `pnpm dev:api`:
   `EXPO_PUBLIC_API_URL=http://localhost:3000` plus `TRUSTED_ORIGINS=http://localhost:8099` in the
   prod `.env`, then sign up → create household → pick chores → log → scan → feed → stats → pass →
   household → settings in the web preview. The full flow has only ever run against the dev API.
3. **The seed against the *development* stack after T14's changes** (`docker compose up -d db` is
   unchanged, but `tsx` moved manifest sections and the lockfile was regenerated). Known issue 8 may
   still force a drop/recreate first — the resume recipe below has the commands.
4. **`pnpm --filter @hofy/api test:pg`** against a real Postgres. T14 did not re-run it (no API
   behaviour changed), so T15 owns that evidence; T12 last recorded 21/21.
5. **`expo export --platform web`**, which T14 did not run — only `expo config --type public`.
6. **Every command printed in `README.md`, `docs/self-hosting.md` and `docs/building-mobile.md`**
   that T14 did not execute: the volume-snapshot `tar` backup, the restore-over-live sequence, and
   `eas build` (which needs an Expo account and cannot be run here at all — say so rather than
   claiming it).
7. **The lockfile is now load-bearing.** `pnpm install --frozen-lockfile` must stay green: it was
   *red* at `7029003` and any manifest edit without a re-lock breaks every Docker build. Worth one
   explicit check.
8. Teardown state to expect: the `hofy-prod` stack and its volume were removed by T14; the
   `hofy-prod-api:latest` image was kept; the development `db` container was left as found.

**Nine owner questions remain open** (T15 added the `PUSH_DELIVERY` one), all written up in
`docs/roadmap.md` § "Waiting on an owner decision" (plus the two T9 defaults that were not on the
original count): icon on the printed sticker; multiple copies of one sticker; the length of the stats
scroll; whether the feed needs a filter; ownership transfer and deleting a household (neither is
exposed by the API); the missing widget/shortcut art; whether the widget should ever show points or
balances; and whether push delivery should be an explicit `PUSH_DELIVERY=expo|console` setting rather
than being inferred from `EXPO_ACCESS_TOKEN`. None of them blocked T15.

**Verification policy applied to T14 (2026-09-20).** Native assess (8 untracked files declared): **high**
(`process_boundary` in `apps/api/Dockerfile`; 15 paths, 1467 lines) → independent read-only verifier → **fail**
(V1 high CONFIRMED, V2 medium, V3–V8 low) → the one scoped correction, recorded above. Parent spot-check after the
correction: every Postgres password generator is `openssl rand -hex 24`; `apps/api/src/seed` is in `.dockerignore`;
prod compose `config` exits 1 without `POSTGRES_PASSWORD`, without `BETTER_AUTH_SECRET` and without `PUBLIC_URL`,
exits 0 with all three; `pnpm install --frozen-lockfile` passes. Nothing in `apps/api/src` or
`packages/domain/src` changed.
**Verification policy applied through T13** (T11 and T12 recorded in their entries before commits
`97e426a` and `5b02965`). T13, 2026-09-20: native assess (21 untracked files declared) → **medium**
(`configuration_change` on `.env.example`, the owner's unstaged file, not part of T13; 43 paths, 2382
lines); writer on a full-size model → self-verification + parent re-run suffices. Parent re-ran: mobile
613, typecheck, lint — all green; outside `apps/mobile` only `pnpm-lock.yaml` and this ledger changed.

Resume recipe: read this file fully, then the spec; `docker compose up -d db`; **if the seed refuses with
"still a member of a household this seed did not create" (known issue 8 — T12's preview left
`tomas-t12@hofy.test` in Casa Demo), drop and recreate the database first**:
`docker compose exec -T db psql -U hofy -d postgres -c "DROP DATABASE IF EXISTS hofy WITH (FORCE)"` then
`… -c "CREATE DATABASE hofy OWNER hofy"`. Then seed with `DATABASE_URL=postgres://hofy:hofy@localhost:54329/hofy
BETTER_AUTH_SECRET=<≥32 chars> PUBLIC_URL=http://localhost:3000 SEED_PASSWORD=<≥12 chars>
pnpm --filter @hofy/api seed --reset --allow-existing-users` (users `ana|luis|mia@hofy.test`), boot the API
with the same variables **plus `TRUSTED_ORIGINS=http://localhost:8099`**, and run
`pnpm --filter @hofy/mobile exec expo start --web --port 8099`. Metro still exhausts Windows file handles
(`EMFILE` on its own cache): delete `%LOCALAPPDATA%\Temp\metro-cache` and restart with `--clear`. The typed
route table (`.expo/types/router.d.ts`) is generated and git-ignored, and **`expo export` does not
regenerate it** — after adding a route, start the dev server once and load a page, or `pnpm typecheck`
will fail on the new path. The mobile app imports `type AppRouter` from `@hofy/api/router` and
rules/schemas/catalog from `@hofy/domain`. Mobile UI writers: Opus (taste ≥ 7 per owner's model table).
