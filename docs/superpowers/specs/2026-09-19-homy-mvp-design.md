# Homy MVP — Design Spec

Date: 2026-09-19 · Status: accepted (owner delegated all open decisions to the recommended option)

## 1. Product

Homy is a cozy household-chore tracker. Members of a **household** log chores in one tap (home
dashboard, QR sticker, deep link, widget). Every log records who/when, earns points, feeds an
activity stream, and powers fairness statistics so chores even out. Points can be spent to **pass**
a scheduled chore to the next member. Self-hosted first, public SaaS later.

Principles:

1. **Logging is one tap.** Anything slower than "open → tap tile" is a bug.
2. **Cozy, not corporate.** Warm paper tones, sage greens, serif display type, soft shapes, gentle motion.
3. **Fairness without blame.** Copy nudges kindly; never shames.
4. **Self-hostable.** One `docker compose up`. No mandatory third-party service except Expo Push.

### MVP scope

| # | Feature | Notes |
|---|---------|-------|
| 1 | Email+password auth | better-auth; OAuth later |
| 2 | Onboarding: create first household or join by code | pick starter chores from catalog |
| 3 | Multiple households per user + switcher | |
| 4 | Default chore catalog + custom chores | icon, area, effort→points |
| 5 | One-tap logging from Home, with Undo | sources: `app`, `qr`, `link`, `widget` |
| 6 | QR stickers: per-chore QR, in-app scanner, printable sticker sheet (PDF) | |
| 7 | Recurring chores: every N days / weekdays / day of month | one open task per chore |
| 8 | Assignment: anyone / fixed / rotate (per occurrence, week, month) | |
| 9 | Points ledger; spend points to **pass** a task | |
| 10 | Stats: per member, per chore, over time, fairness balance score | |
| 11 | Push notifications: activity, streak nudge, reminders, pass, kudos — each toggleable | |
| 12 | Activity feed with kudos reactions | added value |
| 13 | Android home-screen widget + app-icon quick actions | best effort, deep-link based |
| 14 | Entitlements stub (`free`/`plus`), everything enabled | future paywall |
| 15 | i18n: English + Spanish | |
| 16 | Docker self-hosting | |

Out of MVP (documented in `docs/roadmap.md`): iOS WidgetKit widget, headless widget logging, offline
queue, realtime sockets, OAuth/Apple sign-in, password reset emails, dark theme, vacation/away mode,
weekly recap, shared shopping list, rewards shop, photo proof, chore suggestions, billing.

## 2. Architecture

pnpm monorepo, TypeScript strict everywhere, Node 22.

```
apps/api          Hono HTTP server: tRPC (/trpc), better-auth (/api/auth), QR landing (/q/:token), /health
apps/mobile       Expo SDK 57 app (expo-router), also runs on web for development/verification
packages/domain   Pure TS: rules, zod schemas, chore catalog, entitlements. No I/O. 
docs/             spec, self-hosting, building, assets-needed, roadmap
odd/tasks/        ODD feature ledger
```

- `@homy/domain` is imported by both apps. The mobile app imports **only types** from `@homy/api` (`AppRouter`).
- API is hexagonal with screaming module folders. Each module: `application/` (use-cases taking a `deps`
  object of ports), `infra/` (Drizzle repositories, adapters), `router.ts` (tRPC). Ports: repositories,
  `Clock`, `PushSender`, `IdGenerator`. Rules live in `@homy/domain`, never in routers.

```
apps/api/src/
  platform/      config(env via zod), db (drizzle schema, migrations, client), clock, ids, trpc (context, middlewares), server, scheduler-runner
  auth/          better-auth instance + session → ctx.userId
  households/    create, join, leave, members, invite code, settings
  chores/        CRUD, archive, catalog seeding, qr tokens
  tracking/      log chore, log by QR token, undo
  schedule/      task materialization, rotation, pass, reminders, scheduler tick
  points/        ledger, balances
  activity/      feed, reactions (kudos)
  stats/         summaries
  notifications/ push tokens, prefs, PushSender port, ExpoPushSender, ConsolePushSender, notification composer
  billing/       entitlements lookup (plan → features) — stub
```

### Tech choices

| Concern | Choice |
|---------|--------|
| HTTP | Hono + `@hono/node-server` |
| API | tRPC v11 (`@hono/trpc-server`), zod inputs, superjson |
| DB | Postgres 17, Drizzle ORM + drizzle-kit migrations (SQL files committed, applied on boot) |
| Tests | Vitest. DB tests run against **PGlite** (in-process Postgres) with the real Drizzle repositories |
| Auth | better-auth (email+password, Drizzle adapter, `@better-auth/expo` plugin) |
| Push | Expo Push API via `expo-server-sdk`, behind `PushSender` port |
| Scheduler | In-process 60 s tick calling `runSchedulerTick(now)`; production runner guards with `pg_try_advisory_lock` |
| Mobile data | `@trpc/tanstack-react-query` + TanStack Query, optimistic logging |
| Mobile state | Zustand only for session-local UI state (active household id persisted) |
| Styling | StyleSheet + typed design tokens (no CSS framework), Reanimated for motion, expo-haptics |
| Icons | `phosphor-react-native` (duotone) as placeholder behind an `iconKey` registry; painted PNGs can replace per key |
| Charts | Hand-built with `react-native-svg` (stacked bars, split bars, donut, balance gauge) |
| QR | `expo-camera` scanning; `react-native-qrcode-svg` on screen; `qrcode` (SVG string) + `expo-print`/`expo-sharing` for sticker PDF |
| i18n | `i18next` + `react-i18next` + `expo-localization`; `en`, `es` |
| Lint/format | Biome |

## 3. Domain model

IDs: text (UUIDv7). All timestamps `timestamptz`. "Local date" = `YYYY-MM-DD` in the household's IANA timezone.

| Entity | Fields (essential) |
|--------|--------------------|
| `user` | better-auth tables (`user`, `session`, `account`, `verification`) + `avatarKey`, `avatarColor`, `locale` on user |
| `household` | id, name, timezone, inviteCode (unique), plan (`free`\|`plus`), streakThreshold (default 3), defaultReminderTime (default `09:00`), createdAt |
| `membership` | id, householdId, userId, role (`owner`\|`member`), joinedAt, leftAt?, notifyActivity, notifyReminders, notifyFairness, notifyKudos (all default true). Unique (householdId,userId) |
| `chore` | id, householdId, name, iconKey, area, points (1–50), qrToken (unique, 16+ chars url-safe), recurrence (jsonb, null = not recurring), assignment (jsonb), rotationCursor (int), rotationAnchor (local date), reminderTime?, isFavorite, sortOrder, archivedAt?, catalogKey? |
| `chore_log` | id, householdId, choreId, memberId, doneAt, source (`app`\|`qr`\|`link`\|`widget`), taskId?, points, passBonus, undoneAt? |
| `task` | id, householdId, choreId, dueOn (local date), assigneeId? (membership id), status (`open`\|`done`), passedFromId?, passCost?, completedLogId?, lastRemindedOn?, createdAt. **At most one `open` task per chore** |
| `points_entry` | id, householdId, memberId, delta, reason (`chore_log`\|`pass_spent`\|`pass_bonus`\|`undo`), refId, createdAt. Balance = Σ delta |
| `reaction` | id, logId, memberId, emoji; unique (logId, memberId) |
| `push_token` | id, userId, token (unique), platform, createdAt, lastSeenAt |

"Member" always means a `membership` row (a user inside one household).

### 3.1 Rules (all implemented and unit-tested in `@homy/domain`)

**Recurrence**

```ts
type Recurrence =
  | { kind: 'interval'; everyDays: number }        // 1..365, floats: next due = completion date + everyDays
  | { kind: 'weekly'; weekdays: number[] }         // ISO weekday 1=Mon..7=Sun, non-empty
  | { kind: 'monthly'; dayOfMonth: number | 'last' } // 1..31, clamped to month length
```

- `firstDueOn(recurrence, today)`: interval → today; weekly/monthly → first matching date ≥ today.
- `nextDueOn(recurrence, { completedOn, previousDueOn })`: interval → `completedOn + everyDays`;
  weekly/monthly → first matching date strictly after `max(completedOn, previousDueOn)`.
- A task stays `open` (and is "overdue" when `dueOn < today`) until someone logs the chore. Missed
  occurrences do **not** pile up.

**Assignment**

```ts
type Assignment =
  | { mode: 'anyone' }
  | { mode: 'fixed'; memberId: string }
  | { mode: 'rotate'; memberIds: string[]; period: 'occurrence' | 'week' | 'month' }
```

- `occurrence`: assignee = `memberIds[rotationCursor % n]`; cursor increments when a task is **created**.
- `week` / `month`: assignee = `memberIds[periodsBetween(rotationAnchor, dueOn) % n]` (ISO weeks / calendar months).
- Members who left the household are skipped; if none remain, falls back to `anyone`.
- Anyone may complete any task; credit goes to whoever logged it. Rotation is unaffected.

**Logging**

- Logging a chore creates a `chore_log`, a `points_entry(+chore.points, chore_log)`, completes the chore's open
  task if present (`done`, `completedLogId`) and then materializes the next task.
- If the completed task was passed (`passedFromId` set) and the logger is not the passer, logger also gets
  `points_entry(+passBonus, pass_bonus)` where `passBonus = chore.points`.
- Duplicate guard: same member + same chore, `doneAt` within ±60 s of an active log's → returns the existing log
  (idempotent double-tap / double-scan, and a resubmitted backdated log too).
- `doneAt` defaults to now; may be backdated up to 7 days, never in the future.
- Undo: the logger may undo within 24 h. Sets `undoneAt`, writes compensating `points_entry(undo)`, reopens
  the task it completed (and deletes the successor task if that one is still open and untouched). Undone logs
  are excluded everywhere.
  - The undo is refused with `undo_would_overdraw` when the compensation (points plus any pass bonus) would take
    the logger's balance below zero — points already spent on a pass cannot be handed back.
  - The schedule is only restored when this is the chore's most recently *written* active log, and only while the
    chore still repeats and is not archived; otherwise the points are reversed and the calendar is left alone.
    Withdrawing a successor task gives its turn back to the rotation (`rotationCursor` rewinds).
  - A log only withdraws a successor when it **completed a task of its own** (`taskId` is set). A log that closed
    nothing created nothing, so whatever is open came from somewhere else — an edit that made a one-off chore
    repeat, say — and is none of that log's business.
  - A task somebody paid to pass on (`passedFromId` set) is **never** deleted by an undo, neither as a successor
    nor by the rewind below.
  - **Order independence.** Backdating means the newest completion is not the newest log, so two logs of one
    chore can be undone in either order. When the latest active log is undone, its own task is reopened and then
    the chain is rewound while the reopened task's predecessor was completed by a log that is *also* undone:
    the open task is deleted, the turn is given back, and the predecessor is reopened. Both orders therefore end
    on the same calendar — the same single open task, `dueOn`, assignee and `rotationCursor`.

**Pass (spend points)**

- Only the current assignee of an `open` task on a chore with `rotate` assignment (≥2 active members) can pass.
- Cost = `2 × chore.points`; requires balance ≥ cost. Writes `points_entry(-cost, pass_spent)`.
- Task is reassigned to the next active member after the passer in `memberIds`; `passedFromId = passer`,
  `passCost = cost`. `rotationCursor` is untouched → the receiver naturally gets two turns in a row.
- A task can be passed once. The receiver cannot pass it back.
- Stats: the pass counts for the passer as a **"passed" credit** (count 1, effort = chore.points) at the time
  of passing; the eventual completion counts normally for whoever logs it.

**Streak nudge**

- `currentStreak(logs, choreId)`: number of most-recent consecutive logs of that chore by the same member.
- When a log makes `streak ≥ threshold` and `streak % threshold === 0`, and the household has ≥2 members, each
  other member is offered the nudge instead of the plain activity notification, but only actually gets it if
  their `notifyFairness` is on. A recipient whose `notifyFairness` is off still gets the plain activity
  notification as long as their `notifyActivity` is on; one with both off gets neither. Either way, a recipient
  hears about one log at most once.

**Fairness**

- For a period: `effort_i = Σ points of logs by i + Σ points of pass credits by i`.
- `share_i = effort_i / Σ effort`; fair share `f = 1/n`.
- `balanceScore = round(100 × (1 − Σ|share_i − f| / (2 × (1 − f))))`; n<2 or no effort → `null`.
- Labels: ≥85 "In harmony", 65–84 "Slightly tilted", <65 "Out of balance".

**Reminders**

- A task is remindable on local date `d` when `dueOn ≤ d ≤ dueOn + 3`, `lastRemindedOn < d`, and local time ≥
  `chore.reminderTime ?? household.defaultReminderTime`. Recipient: assignee, or every member when unassigned;
  filtered by `notifyReminders`. First day = "due today", later days = "still waiting" copy.

**Invite codes**: 8 chars from `ABCDEFGHJKMNPQRSTUVWXYZ23456789` (~8.5e11 codes), drawn with
`crypto.randomInt`. Input is case-insensitive and forgives spaces and dashes; `formatInviteCode`
renders the display form `XXXX-XXXX`. A code is rotated whenever it is regenerated **and whenever a
member is removed** (§3.2), so the code a removed member still has in their chat history is dead.

**QR payload**: `{PUBLIC_URL}/q/{qrToken}`. `parseQrPayload(text)` accepts that URL (any host), `homy://q/{token}`,
or a bare token, and returns the token or `null`.

**Entitlements**: `can(plan, feature)`; features enumerated (`multipleHouseholds`, `unlimitedCustomChores`,
`advancedStats`, `qrStickers`, `widgets`, `passes`); MVP returns `true` for every plan.

**Catalog**: ~24 default chores `{ key, nameKey (i18n), iconKey, area, points }` across areas `kitchen`, `laundry`,
`cleaning`, `bathroom`, `outdoor`, `pets`, `errands`. Effort→points: 1→5, 2→10, 3→15, 4→20, 5→30.

### 3.2 Membership rules

- Joining is idempotent: the same person tapping the same code twice — even at the same instant — ends
  up with one membership. Leaving and re-joining reuses it.
- A household with no active owner makes its next joiner the owner; an owner who leaves hands the role
  to the longest-standing remaining member.
- **Removing a member rotates the household's invite code in the same transaction**, and the new code is
  returned to the owner who did the removing. Without it the removed person simply retypes the code they
  were let in with.
- `join`, `leave` and `removeMember` take a `FOR NO KEY UPDATE` lock on the `household` row first (§9), so
  concurrent departures and arrivals cannot leave a household with members and no owner, or with two owners.
- `join` looks the code up before it holds that row, so it **re-checks the code against the locked row** and
  answers `invalid_invite_code` when it no longer matches. Without that, a removed member whose `join(oldCode)`
  was already waiting on the lock would be let back in and handed the freshly rotated code.
- A user row cannot be deleted while a membership references it (`ON DELETE RESTRICT`): a membership is
  the root of that person's chore log and points, which are the household's history.

## 4. API surface (tRPC)

All procedures except `health` require a session. Household-scoped procedures take `householdId` and pass
through a membership middleware that loads `ctx.member`. Owner-only: rename/settings, remove member,
regenerate invite, delete household.

| Router | Procedures |
|--------|-----------|
| `me` | `get`, `update({name, avatarKey, avatarColor, locale})`, `registerPushToken`, `unregisterPushToken` |
| `households` | `list`, `create({name, timezone, catalogKeys[]})`, `join({code})`, `get`, `update`, `members`, `regenerateInvite`, `removeMember` → the household with its **rotated** invite code (§3.2), `leave` |
| `chores` | `list`, `get`, `create`, `update`, `archive`, `setFavorite` |
| `tracking` | `log({choreId, source, doneAt?})`, `logByQr({token, source})`, `undo({logId})` |
| `tasks` | `list({householdId})` → overdue/today/upcoming with assignee, `pass({taskId})` |
| `points` | `balances({householdId})`, `ledger({householdId, cursor})` |
| `activity` | `feed({householdId, cursor})`, `react({logId, emoji \| null})` |
| `stats` | `summary({householdId, from, to})` → totals per member, per chore × member, daily/weekly series, streaks, balanceScore |
| `notifications` | `getPrefs({householdId})`, `setPrefs` |

`tracking.log` returns `{ log, pointsEarned, passBonus, balance, completedTask?, nextTask?, streak }` so the
client can render the success moment without refetching.

HTTP extras: `GET /health`; `GET /q/:token` → minimal cozy HTML page that redirects to `homy://q/:token`
with a fallback message; `/api/auth/*` → better-auth.

Errors: domain errors map to tRPC codes (`NOT_FOUND`, `FORBIDDEN`, `BAD_REQUEST` with a stable `reason`
string such as `insufficient_points`, `not_assignee`, `already_passed`, `invalid_invite_code`). Anything
else — a driver error, a bug — reaches the client as `INTERNAL_SERVER_ERROR` with the message
`internal_error` and no `reason`; the real error is logged server-side. Stack traces are never sent, in
any environment, and ids carrying control characters are refused as `BAD_REQUEST` at the input schema.

Procedures that take a `householdId` answer `FORBIDDEN not_a_member` when the caller is not in it — the caller
named the household, so nothing is given away. Procedures reached by a bare id or token (`tracking.log`,
`tracking.logByQr`, `tracking.undo`, `tasks.pass`) instead answer `NOT_FOUND`
(`chore_not_found` / `log_not_found` / `task_not_found`) for anyone who is not an active member of the owning
household, exactly as they answer for an id nobody ever issued.

## 5. Notifications

| Kind | Trigger | Recipients | Pref |
|------|---------|-----------|------|
| activity | chore logged | other members | `notifyActivity` |
| streak nudge | streak hits threshold multiple | other members with `notifyFairness` on (replaces activity for them only; a member with it off still gets plain activity if `notifyActivity` is on) | `notifyFairness` |
| reminder | scheduler tick, §3.1 | assignee / all | `notifyReminders` |
| pass | task passed | receiver | always |
| kudos | reaction added | log author | `notifyKudos` |

The composer builds localized (user `locale`) title/body + `data: { kind, householdId, choreId?, taskId?, logId? }`
for deep-linking on tap. `ExpoPushSender` chunks, sends, and deletes tokens on `DeviceNotRegistered`.
When `EXPO_ACCESS_TOKEN`/tokens are absent the `ConsolePushSender` logs instead. Push failures never fail the use-case.

## 6. Mobile app

Expo SDK 57, expo-router, New Architecture. Container/presentational split, atomic design:

```
apps/mobile/
  app/                       routes only (thin): compose containers
    (auth)/welcome, sign-in, sign-up
    (onboarding)/start, create-household, pick-chores, join, notifications
    (tabs)/index, activity, stats, household
    scan, log-success, q/[token], chore/new, chore/[id], chore/[id]/edit, stickers,
    household/switch, settings/notifications, settings/profile
  src/design/                tokens.ts, theme.ts, typography.ts, motion.ts
  src/ui/atoms|molecules|organisms/   presentational only, no data fetching
  src/features/<feature>/    containers, hooks (tRPC), feature-specific view-models
  src/lib/                   trpc, auth-client, i18n, push, storage, deep-links
  src/widgets/               Android widget + quick actions
  assets/                    fonts, illustrations, icons registry
```

### Navigation & key flows

- Tabs: **Home · Activity · [Scan FAB] · Stats · Household**.
- **Home**: greeting + household switcher pill + my points; "Today" (my open/overdue tasks, each with
  Done / Pass); "Quick log" grid of chore tiles (favorites first). Tap tile → optimistic log → haptic +
  success sheet (points earned, streak, Undo 8 s). Long-press tile → chore detail.
- **Scan**: full-screen camera with cozy frame; on valid token → `logByQr` → same success moment. Invalid → gentle error.
- **Deep link** `homy://q/<token>` (from sticker via phone camera, widget, quick action) → `q/[token]` logs and shows success.
- **Chore editor**: name, icon picker, area, effort (1–5 leaves), recurrence (none / every N days / weekdays /
  day of month), assignment (anyone / one person / take turns + period), reminder time. Sensible defaults; "repeat" collapsed by default.
- **Stickers**: select chores → preview sheet → print/share PDF (A4, 3×4 grid, 60 mm stickers, QR + icon + name).
- **Activity**: grouped by day; each entry has kudos reaction; own entries < 24 h show Undo.
- **Stats**: period chips (7 d / 30 d / 90 d / all), balance gauge, share donut, stacked bars over time,
  per-chore split bars, streak list, "who's carrying what" insight sentence.
- **Household**: members + balances, invite code (copy/share), chores list (manage), stickers, settings, leave/switch/create/join.
- **Onboarding**: welcome → sign up → "Start a home" or "Join with a code" → (create: name → pick starter
  chores, common ones preselected) → notification permission primer → Home. Under one minute.

### Design language ("cozy apothecary")

Reference: painted Ghibli-like shop scenes, sage/cream/teal palette, serif dictionary-style type, rounded
pastel icon tiles, a black cat. **No copyrighted characters or film names in the product.**

| Token | Value |
|-------|-------|
| `paper` (bg) | `#F7F1DF` |
| `paperRaised` (cards) | `#FCF8EC` |
| `sage100/300/500/700` | `#E4ECCB` / `#C5D59A` / `#9DB562` / `#6E8740` |
| `forest` (primary text-on-light accents, primary buttons) | `#3F5426` |
| `teal100/300/600` | `#D6E8E4` / `#A6CDC6` / `#3A7B7E` |
| `marigold` (highlight, points) | `#E39A3B` |
| `terracotta` (danger/overdue, bow red) | `#D2573A` |
| `ink` / `inkSoft` / `inkFaint` | `#2C3527` / `#5C6754` / `#8E977F` |
| `cat` | `#1E2320` |
| `sage800` / `teal700` / `terracottaDeep` (accessible fills under light text, error text on paper) | `#5B7035` / `#367274` / `#AF4830` |

The painted hues above stay for fills, borders, icons and charts. Wherever 12–16 px text sits on a colour, the
derived deep tokens are used instead so every text pair clears 4.5:1 (enforced by `apps/mobile/test/contrast.test.ts`).
Avatars use `memberAvatarColors` (`#5B7035`, `#367274`, `#E39A3B`, `#AF4830`, `#775F8F`, `#BA9970`) with initials in
`ink` or `onDark`, whichever contrasts more; charts keep the member colours listed below.

- Type: display **Playfair Display** (titles, numbers, dictionary-style section headers with a small italic
  phonetic/caption line), body **Nunito** (400/600/700). Scale 12/14/16/20/24/32/40.
- Shape: radius 12/20/28, icon tiles are squircles (radius 28 on 72–88 px) in alternating tile tints
  (`sage100`, `sage300`, `teal100`, `paperRaised`, `sage700` with light icon). Soft shadow, 1 px warm border.
- Texture: subtle paper-grain overlay on the background; botanical SVG sprigs anchored to screen bottoms/headers.
- Mascot: a simple original black-cat SVG (peeking poses) used in empty states, success sheet, onboarding.
- Motion: springy tile press (scale .96), success sheet with floating leaves, number count-up for points. Respect reduce-motion.
- Member colors: 6 cozy hues for avatars and charts (`#6E8740`, `#3A7B7E`, `#E39A3B`, `#D2573A`, `#8B6FA8`, `#B08A5A`);
  charts always pair color with labels.
- Accessibility: contrast ≥ 4.5:1 for text, 48 px touch targets, labels on all pressables.

Assets that must be sourced (exact sizes/placement) are listed in `docs/assets-needed.md`; every slot has a
working vector placeholder so the app ships without them.

### Widgets & shortcuts (best effort — cannot be built on this Windows machine without Android SDK)

- Android widget via `react-native-android-widget`: 2×2 / 4×2 "Quick log" showing up to 4 favorite chores;
  each tile is an `OPEN_URI` click to `homy://q/<token>?source=widget` → app opens straight to the success moment.
- App-icon quick actions via `expo-quick-actions`: "Scan sticker" + top 3 favorites.
- iOS WidgetKit: roadmap (needs macOS).

## 7. Hosting & config

- `apps/api/Dockerfile` (multi-stage, pnpm deploy), root `docker-compose.yml` (postgres + api), `.env.example`.
- Env: `DATABASE_URL`, `PUBLIC_URL`, `BETTER_AUTH_SECRET`, `TRUSTED_ORIGINS`, `EXPO_ACCESS_TOKEN?`, `PORT`,
  `TRUST_PROXY?`.
- `BETTER_AUTH_SECRET` must be ≥32 characters (`openssl rand -base64 32`); production refuses the known
  placeholder values. `TRUSTED_ORIGINS` is an exact list — a wildcard entry such as `*` is refused in every
  environment.
- `TRUST_PROXY` (default `false`) decides where the client address comes from, and every rate limit —
  better-auth's included — keys on that one address:
  - `false`: forwarding headers are ignored entirely and the socket peer address is used. This is correct
    when the API is reachable directly; a client can then neither dodge a limit by rotating
    `X-Forwarded-For` nor drop everyone into one shared bucket by sending a multi-valued one.
  - `true`: assumes **exactly one** reverse proxy hop in front that appends the address it saw to
    `X-Forwarded-For`. Only the **rightmost** entry is read — raw, before any validation — because that is the
    one the proxy wrote and everything a client can forge stays to its left. Its brackets and port are stripped,
    so the `1.2.3.4:5678` and `[2001:db8::1]:443` forms Azure Application Gateway and IIS ARR append are
    understood; if it still does not parse, the socket peer is used and **never** an entry further left. Only
    turn it on when the origin is unreachable except through that proxy. More than one hop is not supported:
    with two proxies the rightmost entry is the inner proxy, not the client.
- Rate limits key on the IPv6 **/64** rather than the full address (IPv4 stays whole), because one subscriber
  owns that whole prefix and can pick a fresh address inside it per connection. better-auth normalizes its own
  keys the same way, so both limiters count one client as one client.
- Migrations applied automatically on boot, under a `pg_advisory_lock` held on its own connection, so two
  instances starting against the same empty database do not both run them. `GET /health` for probes.
- Mobile reads `EXPO_PUBLIC_API_URL`. Builds through EAS (`eas.json` with development / preview / production profiles).
- Dev: `docker compose up db`, `pnpm dev` (api + expo). `pnpm dev:web` for browser preview.

## 8. Testing & verification

- **TDD is ON** for `packages/domain` and `apps/api` use-cases (source: owner delegated decisions; runner: Vitest,
  `pnpm --filter <pkg> test`). Red → green → refactor; behavior-first tests through public interfaces.
- API: use-case tests against PGlite with real repositories, fake `Clock`, recording `PushSender`. Router tests for authz (membership/owner).
- Mobile: `tsc --noEmit`, Biome, `expo export --platform web` smoke build, and visual verification in the web preview.
  Unit tests only for non-trivial view-model logic.
- Root scripts: `pnpm typecheck`, `pnpm lint`, `pnpm test`.

## 9. Security & privacy baseline

- Every household-scoped query filters by `householdId` validated against the caller's membership.
- An id is never an existence oracle: a caller who is not an active member of the owning household gets the same
  `NOT_FOUND` answer for a real chore/task/log id as for one that does not exist (§4).
- **One global lock order, for every transaction: `household` → `membership` → `chore` → `chore_log` → `task`.**
  A transaction takes only the locks it needs, but never out of this order. Two transactions taking the same
  rows in opposite orders is the whole of what a deadlock is, and Postgres answers one of them with a 500.
  - `household` and `membership` rows are locked `FOR NO KEY UPDATE`, **never** `FOR UPDATE`. Inserting a
    `points_entry`, `chore_log` or `task` takes an implicit foreign-key `FOR KEY SHARE` lock on the household
    and membership rows it references; `FOR UPDATE` conflicts with `KEY SHARE` and `FOR NO KEY UPDATE` does not.
    The weaker strength gives the same mutual exclusion without the cycle. (A pass writing `points_entry` while
    a departure held the household `FOR UPDATE` was exactly that cycle.)
  - **One exception, order-sensitive:** `removeMember` rotates `invite_code`, a key column (unique index), which
    escalates its household lock to `FOR UPDATE` late in the transaction. This is safe **only** because it marks
    the member left *before* rotating the code, so it never holds the stronger lock while waiting on a membership
    row. Rotating first deadlocks against a concurrent `tasks.pass` (`40P01`, reproduced on Postgres 17).
  - Per flow: `join`/`leave`/`removeMember` take `household` → `membership`; `tracking.log` and `chores.update`
    take `chore` (then write its `chore_log`/`task`); `tracking.undo` takes `membership` → `chore` →
    `chore_log` → `task`; `tasks.pass` takes `membership` → `chore` → `task`.
  - A use-case reached by an id that names no household — a task id, a log id — reads that row **once without a
    lock**, purely to learn which member and chore it concerns, then takes the locks in order and **re-reads and
    re-validates everything** underneath them. Nothing read before the locks decides anything.
- Writes that decide a chore's one open task (`tracking.log`, `tracking.undo`, `chores.update`, `tasks.pass`)
  serialize on a locked `chore` row; `tracking.undo` and `tasks.pass` additionally lock the member's
  `membership` row, so the same points cannot be spent or reversed twice.
- Writes that decide who is in a household and who owns it (`join`, `leave`, `removeMember`) serialize on a
  locked `household` row (§3.2).
- QR tokens are unguessable (≥96 bits) but only usable by authenticated members of that chore's household.
- Rate limit auth + join endpoints (in-memory limiter for MVP; it resets on restart and does not hold across
  replicas — a shared store is the roadmap item). `households.join` counts **failed** guesses only, against
  three keys at once: the caller, the client address (§7), and one global budget, because accounts are free
  and a code can be swept from many of them. A refusal is `TOO_MANY_REQUESTS rate_limited`; a wrong code is
  always the same `NOT_FOUND invalid_invite_code`, whether or not it is even shaped like a code.
- Invite codes are regenerable and rotate on member removal (§3.2).
- No secrets in the repo; `.env` git-ignored.
