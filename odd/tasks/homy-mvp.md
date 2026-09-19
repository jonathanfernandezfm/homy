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
- [ ] **T8 Auth + onboarding** — welcome, sign in/up, create/join household, pick starter chores, notification primer. Check: end-to-end in web preview against local API.
- [ ] **T9 Home + logging + scan + deep link** — Today tasks, quick-log grid, optimistic log, success sheet, undo, scanner, `q/[token]`. Check: web preview flow; typecheck.
- [ ] **T10 Chore management + stickers** — chore detail/editor (recurrence, assignment, reminder), icon picker, QR display, printable sticker sheet. Check: web preview flow; typecheck.
- [ ] **T11 Activity + stats + passes UI** — feed with kudos/undo, stats charts, pass flow, points ledger. Check: web preview with seeded data; typecheck.
- [ ] **T12 Household + settings + push registration** — members, invite share, switcher, create/join extra households, notification prefs, profile, push token registration + notification tap routing. Check: web preview; typecheck.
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

**Backend (T1–T6) and mobile foundation (T7) complete.** Start **T8 Auth + onboarding** in a FRESH session (owner preference: split sessions at task boundaries); T8 also owns the two session-gate follow-ups deferred from T7. Resume recipe: read this file fully, then the spec; `docker compose up -d db`; seed with `DATABASE_URL=postgres://homy:homy@localhost:5432/homy BETTER_AUTH_SECRET=<≥32 chars> PUBLIC_URL=http://localhost:3000 SEED_PASSWORD=<≥12 chars> pnpm --filter @homy/api seed --reset --allow-existing-users` (users `ana|luis|mia@homy.test`). The mobile app imports `type AppRouter` from `@homy/api/router` and rules/schemas/catalog from `@homy/domain`. Known toolchain risk for T7: the workspace is on TypeScript 7.0.2 — confirm Expo SDK 57 tooling accepts it before building on it. Mobile UI writers: Opus (taste ≥ 7 per owner's model table); apply the verification policy above at every task boundary.
