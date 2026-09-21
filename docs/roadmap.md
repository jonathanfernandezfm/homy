# Roadmap

What Homy deliberately does not do yet, what is waiting on a decision, and what is known to be
imperfect. Nothing here is a promise or a date.

Three sources, merged and de-duplicated: the "Out of MVP" list in the design spec, the questions
each task handed back to the owner rather than guessing, and the defects recorded during
verification and left unfixed on purpose.

## Out of MVP

From the design spec. None of these was started.

### Platform reach

- **iOS.** No Apple build, no App Store presence. The widget in particular needs WidgetKit and a
  macOS machine.
- **Offline queue.** A log made with no network is lost rather than queued and replayed.
- **Realtime.** The feed and stats refresh when a screen asks. No sockets, no live updates between
  phones.
- **Headless widget logging.** A widget tile opens the app to log. Logging from the widget itself,
  without the app coming forward, needs a background worker with a session.

### Accounts

- **OAuth and Sign in with Apple.** Email and password only.
- **Password reset by email.** There is no mail delivery at all. A lost password is a database
  edit today.

### Features

- **Dark theme.** Light only.
- **Vacation / away mode.** No way to say "I am away this week" and have rotation skip you.
- **Weekly recap.** A digest of the week, per household.
- **Shared shopping list.**
- **Rewards shop.** Points buy passes and nothing else.
- **Photo proof** on a log.
- **Chore suggestions** from history.
- **Billing.** The `free` / `plus` entitlement stub exists and every feature is enabled for both.

## Waiting on an owner decision

These were reached during implementation, answered with a defensible default, and written down
rather than guessed at permanently. Each names the alternative.

### Printed stickers

- **Should a sticker carry the chore's icon?** It carries QR plus name today. Icons are React
  components and cannot be embedded in a standalone print document; painted images would fix it
  (see [`assets-needed.md`](./assets-needed.md)). Shipping as is is also a fine answer: one-colour,
  legible, prints cleanly.
- **Multiple copies of one sticker.** Not offered — one chore, one sticker per sheet run. Useful if
  the same chore lives in two rooms.

### Screens

- **The stats screen is one long scroll** of five sections (totals, balance, shares, over time,
  most done, streaks). A fold or a second screen is the alternative.
- **The activity feed has no filter** — every household entry, newest first. Per person, per chore,
  or logs-only are the obvious filters; the spec never asked for one.
- **The quick-log grid shows every active chore, uncapped.** It becomes long past roughly 24
  chores. The alternative is favourites plus the N most-used.
- **A task assigned to somebody else is tappable-to-log from Home**, and credit goes to whoever
  tapped. That follows the points rules, but it is a social decision as much as a mechanical one.

### Households

- **Ownership transfer is not offered**, because the API does not expose it. The owner-only actions
  are rename, settings, remove member and regenerate invite; an heir is promoted only when an owner
  leaves. Adding a `households.transferOwnership` procedure is small and well-scoped.
- **Deleting a household is not implemented** either. Today the only way to be rid of one is for
  everybody to leave it, which leaves the row standing and its invite code live.

### Notifications

- **Should push delivery be a setting of its own?** Today `EXPO_ACCESS_TOKEN` doubles as the
  switch: set, notifications go to Expo; unset, they are written to the API log as `[push] …`
  lines. That keeps `docker compose up` working with no third-party account, and the API now says
  which mode it is in at boot — but the two modes are still chosen by the presence of a credential
  rather than by an explicit choice. The alternative is an explicit `PUSH_DELIVERY=expo|console`,
  which would let a self-hoster say "log only, on purpose" and would let the API refuse to start
  when `PUSH_DELIVERY=expo` is asked for with no token, instead of silently going quiet. It was not
  added here because it is a product decision about the shape of the deployment contract, not a
  defect.

### The widget

- **It shows four chore names and nothing else** — no balances, no streaks, no points. Anybody who
  picks the phone up sees a widget. Showing the reader's points is a different privacy decision and
  a second thing to keep in the snapshot.
- **It has no preview image and the shortcuts have no icons.** See
  [`assets-needed.md`](./assets-needed.md).

## Known defects, recorded and not fixed

Found during verification, judged not worth another correction round. The ones an operator should
care about are repeated in [`self-hosting.md`](./self-hosting.md#known-issues-an-operator-should-know-about).

### Hardening

- **Rate limiters are in-memory.** They reset on restart, are not shared between instances, and
  their check-then-record is not atomic. One attacker with ten or more IPv4 addresses can exhaust
  the global join budget and block household joins for ten minutes. *Fix: a shared limiter store.*
- **Only one reverse-proxy hop is supported.** Two hops collapse every client into one rate-limit
  bucket.
- **An `X-Forwarded-For` ending in a comma** resolves to the last non-empty entry under
  `TRUST_PROXY=true`. *Fix: fall back to the socket address when the last segment is empty.*
- **Clock skew between API instances could misorder "latest log".** *Fix: order by the database's
  own `now()`.*

### Correctness

- **A member removed mid-flight can still spend points** (`schedule/application/pass-task.ts:46`
  discards the re-read membership). *Fix: check `leftAt` on the locked row.*
- **An undo can rewind a rotation cursor an assignment edit already reset**
  (`tracking/application/undo-log.ts:156-158`), letting one member take two turns in a row.
  Sequence: log → edit to one-off → edit back to rotate → undo.
- **Households created before the eight-character invite code** would be unjoinable until
  regenerated. No such data exists.

### Demo seed (development only, never in the production image)

- A pre-existing account on a demo email (`ana@homy.test`) with no membership is deleted by
  `--reset`; if that person solo-owns a household they named "Casa Demo", it goes too.
- `--reset`'s decision reads run outside the delete transaction, so a real user joining Casa Demo
  in that millisecond gap loses their membership, logs and points. The account survives.
- Once any outsider has ever been in the seeded Casa Demo, `--reset` refuses permanently with a
  misleading message and a plain seed fails on "User already exists". Manual cleanup, no data lost.
- Migrations are applied before the "only demo users" guard, so a database that is then refused has
  still received DDL.

## Developer experience

- **`expo-dev-client` is not a dependency**, so the `development` EAS profile needs it installed
  first. The `preview` profile needs nothing extra.
- **`react-native-web` warns that `shadow*` props are deprecated.** Moving to `boxShadow` changes
  Android `elevation`; untested, left as is.
- **The date helpers' Hermes behaviour is unverified.** `local-date.ts` carries a defensive
  `hour % 24` and rejects a `dayPeriod` part in case Hermes ignores `hourCycle: 'h23'`. A device
  smoke test would settle it.
- **The API image runs TypeScript through the `tsx` loader** rather than a compiled bundle, because
  `packages/domain` publishes its TypeScript source as its only entry point and Metro resolves that
  same entry. Compiling would mean a second build graph for every package. Worth revisiting if
  boot time or image size ever matters.
