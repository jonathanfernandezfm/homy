# Plan your day

Locator: `odd/tasks/plan-your-day.md` · Engram mirror: `odd/plan-your-day/tasks`

## Objective

A "Plan your day" button on Home opens a checklist of the household's chores. The user ticks some, picks
who they are for (default: themselves) and saves; each ticked chore shows up once under Today, assigned to
that member, without changing its recurring schedule.

## Problem / why

Today the only way to get a chore into Today is to edit its recurrence, which changes the schedule forever.

## Decisions (owner, 2026-09-26)

- Planning **moves the chore's existing open task** (one open task per chore stays an invariant). Doing a
  planned chore counts as its pending occurrence: a weekly Saturday chore planned and done on Wednesday is
  next due the following Saturday.
- A planned chore not done that day **stays overdue** (no revert).
- Planning for someone else sends them **one grouped push**; planning for yourself sends nothing.
- Planning is **free**: any chore, any active member (no pass cost).

## Design

- `task.scheduled_due_on` (nullable local date): the original due date, kept the first time a plan moves a
  task. On completion `previousDueOn = scheduledDueOn ?? dueOn`, so the covered slot is not repeated.
- Recurring chore, open task due after today → `dueOn = today`, reassign. Due today or overdue → reassign only.
- Chore without recurrence (no open task) → insert a one-off task due today; its completion materializes
  nothing after it.
- Rotation cursor untouched (like a pass). Editing a chore's schedule afterwards drops the plan (existing
  `resettleOpenTask`).
- Domain: pure `planTask` decision. API: `tasks.planDay({ assigneeId, choreIds })` in the `schedule` module,
  one transaction, spec §9 lock order, chores locked in sorted id order; publishes `day_planned` → push to
  the assignee when they are not the planner.
- Mobile: Home button → `plan-day` screen (container/view): assignee `OptionChips` on top, chores grouped by
  area as `SelectableTile`s (badge on ones already in Today), "Plan N chores" button.

## Scope

In: domain, API (migration, use case, router, event, push copy en/es), mobile screen + Home entry, i18n
en/es, tests. Out: reverting unfinished plans, planning for future days, pass-cost planning.

## Constraints

- Artifacts in English. Conventional commits, no AI attribution. Owner asked to **commit as we go** (one
  commit per task). Another agent may be editing the tree concurrently: stage only this feature's paths.
- ~400 changed lines per task is advisory only.

## TDD

Mode: **ON** for `packages/domain` and `apps/api` (source: `odd/tasks/homy-mvp.md` § TDD). Runner: Vitest —
`pnpm --filter @homy/domain test`, `pnpm --filter @homy/api test`. Mobile: functional checks —
`pnpm --filter @homy/mobile typecheck`, `pnpm --filter @homy/mobile test`, `pnpm lint`.

## Tasks

- [x] **P1 Domain: `planTask` decision (TDD)** — pure function + tests in `packages/domain`.
- [x] **P2 API: plan the day (TDD)** — migration `scheduled_due_on`, repo `plan`, `planDay` use case + tRPC
  `tasks.planDay`, `logChore` uses `scheduledDueOn`. Tests: move, reassign-only, one-off, slot kept after
  completion, rejections (non-member, inactive assignee, archived, foreign chore).
- [x] **P3 API: `day_planned` push (TDD)** — event + grouped notification en/es to the assignee only when
  they are not the planner.
- [x] **P4 Mobile: Plan your day screen** — Home button, `plan-day` route, container/view, selection helpers
  + tests, i18n en/es.

## Progress

- 2026-09-26: design approved by owner; feature doc created.
- 2026-09-26: P1 done (`cb05bcc`). `planTask` in `packages/domain/src/planning.ts` returns `move` / `reassign` /
  `create` or `chore_archived` / `assignee_not_active`. A repeating chore with no open task also gets `create`
  (due today): same outcome the scheduler safety net would produce, and its completion materializes normally.
  RED observed (planTask missing), then GREEN: `pnpm --filter @homy/domain test` 323 passed.
- 2026-09-26: P2 done. Migration `0003_task_scheduled_due_on` (drizzle-kit generate), repo `plan()` (open tasks
  only), `planDay` use case + `tasks.planDay` (memberProcedure, 1..100 chore ids, deduped, input order kept),
  `day_planned` event (dispatcher ignores it until P3), `logChore` uses `scheduledDueOn ?? dueOn`. Choices:
  `assignee_not_active` maps to `NOT_FOUND member_not_found` (existing client reason, no new contract string);
  locks = assignee membership, then chores in id order, then their tasks; every chore is decided before any
  write; pass fields are left untouched (a passed task keeps its rescue bonus). RED observed (no procedure; the
  Saturday regression fails with 2026-09-26 when `logChore` still uses `dueOn`), then GREEN:
  `pnpm --filter @homy/api test` 473 passed / 21 skipped; `pnpm typecheck` ok; `pnpm lint` ok (1 config info).
- 2026-09-26: P3 done (`c905918`). New push kind `plan` (data `{ kind, householdId }`, no chore/task id since one
  push covers several): copy keys `plan_one` names the chore (catalog names translated), `plan_many` counts them,
  en/es ("Owner planned 3 chores for you today" / "Owner te ha apuntado 3 tareas para hoy"). Sent only to the
  assignee, never when planner == assignee, and — like a pass — regardless of notification switches (no pref
  category added). Mobile routes unknown kinds to Home already, which is the right screen; P4 should add `plan`
  to `PUSH_KINDS` / `NOTIFICATION_KINDS` (→ `/`). RED observed (4 of 5 new dispatch tests failed: no push), then
  GREEN: `pnpm --filter @homy/api test` 478 passed / 21 skipped; `pnpm typecheck` ok; `pnpm lint` ok (1 info).
- 2026-09-26: fixed the open issue from P2: an assignment-only chore edit re-creates the open task with its kept
  `dueOn` and now also its `scheduledDueOn` (`MaterializeContext.scheduledDueOn`, honoured only together with a
  kept `dueOn`); a recurrence edit still drops the plan. RED observed (re-created task had `scheduledDueOn: null`),
  then GREEN: `pnpm --filter @homy/api test` 480 passed / 21 skipped; `pnpm typecheck` ok; `pnpm lint` ok (1 info).

- 2026-09-26: P4 done. Home: secondary "Plan your day" button (calendar-plus icon) under the Today header (the
  header's action slot keeps the overdue chip). Route `app/plan-day.tsx` (plain stack push, like `/points`) →
  `features/plan-day/{plan-day-container,plan-day-view,plan-selection}`: "Who is it for?" teal `OptionChips`
  (reader first, labelled "Name (you)", default = reader), chores from `chores.list` grouped by area as
  `SelectableTile`s, chores open in Today/overdue (from `tasks.list`, non-blocking) carry a small "Today" tag
  (new optional `note` prop on `SelectableTile`, read out as "Already in Today"), "Plan N chores" button (ref latch,
  disabled at 0). Success invalidates `tasks.list` + `chores.list` and goes back; a refusal shows
  `errorMessageForReason` and re-reads the lists. Push kind `plan` → `/` in `PUSH_KINDS` and `NOTIFICATION_KINDS`.
  i18n en/es (`home.planDay*`, `planDay.*`, plural pair checked in `plurals.test.ts`). Checks:
  `pnpm --filter @homy/mobile typecheck` ok; `pnpm --filter @homy/mobile test` 733 passed (17 new in
  `plan-selection.test.ts`); `pnpm lint` ok (1 config info); `pnpm --filter @homy/mobile export:web` ok. Not
  checked on a device or in a browser.

## Next step

Done — owner review.
