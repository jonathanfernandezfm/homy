# Live updates

Locator: `odd/tasks/live-updates.md` · Engram mirror: `odd/live-updates/tasks`

## Objective

When one household member changes something (logs, undoes, passes, plans, edits a chore, membership
changes), every other member's open app refreshes the affected screens within a second or two, without a
manual refresh. Stats reflect a just-logged chore immediately.

## Problem / why

- `useLogger().refresh()` (`apps/mobile/src/features/logging/use-logger.ts`) never invalidates
  `stats.summary`, so Stats keeps showing pre-log data for up to `staleTime` (30s) or longer.
- `refetchOnWindowFocus` is a no-op in React Native without `focusManager` wired to `AppState`, so returning
  to the app shows cached data.
- Nothing pushes other members' changes to an open app.

## Design

- **Transport: tRPC v11 subscriptions over SSE** (`httpSubscriptionLink`), not raw WebSockets: one-way
  signal, plain HTTP through the reverse proxy, fits the existing Hono + `@hono/trpc-server` stack.
- **Signals, not data.** The server streams `{ householdId, scopes }` "something changed" events; the client
  invalidates the matching query paths. Server stays the source of truth.
- **Source of events: the existing `EventBus`** (`apps/api/src/platform/events.ts`). An in-process realtime
  hub subscribes to it (single API instance, so no Redis / LISTEN-NOTIFY yet). Mutations that do not publish
  a domain event today (chore CRUD, household/member changes, profile) publish a lightweight change signal.
- **Scope:** per `householdId`; the subscription authenticates with the same better-auth session and the same
  membership guard as `memberProcedure`. Keep-alive pings so proxies do not idle-close the stream.
- **Mobile:** subscribe only while the app is foregrounded; on reconnect / foreground, invalidate everything
  once to catch missed events.

## Scope

In: mobile quick fixes, API realtime hub + subscription + emits, mobile subscription link + invalidation,
deploy notes for SSE through the proxy. Out: multi-instance fan-out, background delivery (push already
covers it), sending data payloads over the stream.

## Constraints

- Artifacts in English. Conventional commits, no AI attribution. Do not commit unless the owner asks.
- ~400 changed lines per task is advisory only.

## TDD

Mode: **ON** for `packages/domain` and `apps/api` (source: `odd/tasks/homy-mvp.md` § TDD). Runner: Vitest —
`pnpm --filter @homy/api test`. Mobile: functional checks — `pnpm --filter @homy/mobile typecheck`,
`pnpm --filter @homy/mobile test`, `pnpm lint`.

## Tasks

- [x] **L1 Mobile quick fixes** — invalidate `stats.summary` (and any other stats-affected query) after
  log/undo and other stats-affecting mutations; wire TanStack `focusManager` to `AppState`. Check: mobile
  typecheck, tests, lint.
- [x] **L2 API realtime hub + subscription (TDD)** — in-process hub fed by the `EventBus`, per-household
  fan-out, `realtime.events` tRPC subscription (SSE) guarded like `memberProcedure`, keep-alive. Check: api
  tests, typecheck, lint.
- [x] **L3 API: signal every household-visible mutation (TDD)** — chore CRUD/archive/favorite, household
  rename/invite/remove/leave/join, profile changes visible to others. Check: api tests.
- [x] **L4 Mobile live subscription** — `splitLink` + `httpSubscriptionLink` with an EventSource polyfill that
  can send the session cookie header on native; scope → query-path invalidation; foreground-only; catch-up on
  reconnect. Check: mobile typecheck, tests, lint; live check in two browser sessions against local API.
- [x] **L5 Deploy notes** — reverse proxy settings for SSE (no buffering, timeouts). Check: readback.

## Progress / evidence

- L1: stats.summary invalidated after log/undo (logger + activity), pass, chore save/archive, removeMember, profile edit; not planDay (stats do not read tasks). `followAppFocus()` wires focusManager to AppState on native. mobile typecheck pass, tests 733/733, lint pass.

- L2/L3: new `realtime` module (hub + `realtime.events` SSE subscription, input {householdId}, yields `ChangeSignal` {householdId, scopes: ChangeScope[]}, both exported from `@homy/api/router`). New `household_edited` event for chore/settings/invite/membership/member_profile/reaction edits; dispatcher ignores it. sse.ping 10s, client reconnectAfterInactivityMs 25s. Session checked on open only; removed member stream returns. api tests 520 pass/21 skipped, typecheck pass, lint pass; RED observed before GREEN.

- L4: splitLink + httpSubscriptionLink; native uses event-source-polyfill with the cookie header read on each connect, web uses EventSource withCredentials. `features/realtime/` maps each ChangeScope to query paths exhaustively; foreground-only; refetches everything on reconnect and when the server ends the stream. mobile typecheck pass, tests 748/748, lint pass, api typecheck pass. Live check on web: a rename from another session showed up after ~0.9s. Native only type-checked, not run on a device.
- L5: tRPC already sends X-Accel-Buffering: no + Cache-Control: no-transform (guarded by an assertion in test/server.test.ts); proxy notes in docs/self-hosting.md § Live updates. server.test 20/20, lint pass.

## Next step

Device check on Android/iOS (foreground/background catch-up); commit when the owner asks.
