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
- [ ] **T5 Activity + notifications + scheduler (TDD)** — `activity` feed + kudos reactions, push tokens (`me.registerPushToken`), prefs, localized composer (en/es, incl. catalog chore names), Expo + console senders, dispatch for activity/streak/pass/kudos, scheduler tick (materialization safety net + reminders) and runner with advisory lock. Check: api tests green.
- [ ] **T6 Stats + demo seed (TDD)** — `stats.summary`, plus `pnpm --filter @homy/api seed` creating a demo household (3 users, several weeks of logs, tasks, passes) for UI verification. Check: api tests green, seed runs against compose Postgres.
- [ ] **T7 Mobile foundation** — Expo app, design tokens, fonts, atoms/molecules, mascot + botanical SVGs, i18n, tRPC + auth clients, navigation skeleton, a `/_design` gallery route. Check: typecheck, web export, visual review of gallery.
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

## Next step

Verify T3 independently (follow-up b), then T5.
