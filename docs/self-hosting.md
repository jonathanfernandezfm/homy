# Self-hosting Homy

This guide runs the Homy API and its database on one machine with Docker, for one household or a
few. Everything here was run against the repository as it stands; no command is invented.

The mobile app is a separate build — see [`building-mobile.md`](./building-mobile.md). The browser
build of that same app is a separate container, which is how an iPhone uses Homy: see
[hosting the web build](#the-web-build-and-web_app_url) below, and
[`coolify.md`](./coolify.md) for deploying the whole thing on Coolify instead of Compose.

## Requirements

- Docker Engine 25+ with the Compose plugin (`docker compose version`). Verified on Docker Desktop
  4.43.2 / Engine 28.3.2, Compose v2.38.2.
- About 1 GB of disk for the images, plus the database.
- A machine the phones can reach. A LAN address is enough to start with; a domain name and TLS are
  needed before the app leaves the house.

You do not need Node.js or pnpm on the server. The image builds them in.

## Quick start

```sh
git clone <your fork of this repository> homy
cd homy
```

Create a `.env` file next to `docker-compose.prod.yml`. Compose reads it automatically, and it is
already git-ignored. Generate both secrets — do not type them by hand:

```sh
printf 'POSTGRES_PASSWORD=%s\n' "$(openssl rand -hex 24)"      >> .env
printf 'BETTER_AUTH_SECRET=%s\n' "$(openssl rand -base64 32)"  >> .env
printf 'PUBLIC_URL=http://localhost:3000\n'                    >> .env
```

**`-hex`, not `-base64`, for the database password.** It is pasted into `DATABASE_URL`, and `pg`
parses that with `new URL()`. Base64's alphabet contains `/` and `+`; a `/` ends the URL's
authority section, and the API dies at boot with `TypeError: Invalid URL` before it ever listens —
about two runs in five, because base64 output usually contains at least one. Any password you
choose yourself must likewise avoid `/`, `@`, `#`, `?` and `:`. `openssl rand -hex 24` gives you
48 hexadecimal characters and cannot produce one.

`BETTER_AUTH_SECRET` never goes near a URL, so base64 is fine there.

`PUBLIC_URL` has no default. Compose refuses to start without it, because the value is printed
into every QR sticker — see [below](#public_url-is-printed-on-your-furniture).

Then bring it up:

```sh
docker compose -f docker-compose.prod.yml up --build -d
```

Two containers start: `db` (Postgres 17) and `api`. The API waits for the database to report
healthy, applies its migrations, and starts listening. Check it:

```sh
curl http://127.0.0.1:3000/health
# {"status":"ok","version":"0.1.0"}
```

`docker compose -f docker-compose.prod.yml ps` should show both services `healthy`.

If `POSTGRES_PASSWORD`, `PUBLIC_URL` or `BETTER_AUTH_SECRET` is missing, Compose refuses before it
starts anything and names the variable. There is no fallback value for any of the three.

### `PUBLIC_URL` is printed on your furniture

`PUBLIC_URL` is the address a QR sticker carries. A sticker printed while it said
`http://localhost:3000` is unreadable from every device except the server itself, and the only fix
is to print the stickers again. Set it to the address people and phones actually use **before** you
print anything:

| How people reach Homy | `PUBLIC_URL` |
|---|---|
| Only from the server, while you try it out | `http://localhost:3000` |
| From phones on the same Wi-Fi | `http://192.168.1.10:3000` — the server's LAN address, and set `API_BIND=0.0.0.0` |
| From anywhere, through a reverse proxy | `https://homy.example.org` |

It is also the base URL better-auth signs into session cookies, so it has to match where the
browser or app actually is, not just resolve.

### What the stack does and does not publish

- The API is published on `127.0.0.1:3000` — loopback only, because the usual shape is a reverse
  proxy on the same host. To reach it from the LAN directly, set **both** `API_BIND=0.0.0.0` and a
  `PUBLIC_URL` carrying that LAN address, and read the TLS section first.
- The database is **not** published at all. It is reachable from the `api` container over the
  Compose network and from your shell through `docker compose … exec db`.
- The Compose project is named `homy-prod`, so it never collides with the development database in
  `docker-compose.yml` (`docker compose up -d db`, project `homy`). The two can run side by side.

## Environment reference

Every variable below is read once at boot by `apps/api/src/platform/config.ts` and validated there.
A variable set to the empty string counts as unset. Invalid configuration throws at boot with the
offending variable named — the container will not start half-configured.

| Variable | Required | Default | What it accepts |
|---|---|---|---|
| `DATABASE_URL` | **yes** | — | Any non-empty Postgres connection string. Compose builds it as `postgres://homy:$POSTGRES_PASSWORD@db:5432/homy`, so the password must be URL-safe. |
| `BETTER_AUTH_SECRET` | **yes** | — | At least 32 characters. Every session is signed with it; changing it signs everybody out. When `NODE_ENV=production` the known placeholders are refused outright (anything matching `change-me`/`change_me`/`changeme`, `your-secret…`, or exactly `secret`/`changeit`). |
| `PUBLIC_URL` | in the API: no, default `http://localhost:3000`. **In `docker-compose.prod.yml`: yes** | — | A URL. This is the address printed into QR sticker payloads and the base URL better-auth signs into cookies, so it must be the address people actually reach. Trailing slashes are stripped. The production Compose file removes the default on purpose. |
| `TRUSTED_ORIGINS` | no | empty | Comma-separated **exact** browser origins allowed through CORS, in addition to `PUBLIC_URL`. An entry containing `*` is refused in every environment. Only browsers need this: the native app sends no `Origin`, and the app's own `homy://` scheme is added to better-auth's trusted list automatically. |
| `WEB_APP_URL` | no | unset | An `http(s)` URL: where the [web build](#the-web-build-and-web_app_url) is hosted. Trailing slashes are stripped; a value containing `*` is refused at boot. Set it and its **origin** joins the CORS and better-auth allow-lists on its own (so it does not also belong in `TRUSTED_ORIGINS`), and the `/q/<token>` landing page offers the browser to any phone that cannot open `homy://`. Unset, the API behaves exactly as it does with no web build. |
| `PORT` | no | `3000` | Integer, 1–65535. Inside the container leave it alone and remap the published port instead. |
| `NODE_ENV` | no | `development` | `development`, `test` or `production`. **The image sets `production`.** |
| `TRUST_PROXY` | no | `false` | `true` or `false`. Surrounding whitespace and capitalisation are forgiven (`" TRUE "` is `true`); anything else — `1`, `yes`, `on` — fails at boot rather than being read as false. See below. |
| `EXPO_ACCESS_TOKEN` | no | unset | **This variable is what turns push delivery on.** Set it, and notifications are sent to devices through Expo. Leave it unset and the API still composes every notification and writes it to its own log as a `[push] …` line, but nothing ever reaches a phone. The API prints which of the two it is doing in one line at boot (`Push sender: expo` / `Push sender: console`). See [Push notifications](#push-notifications). |
| `VAPID_PUBLIC_KEY` | no | unset | Web Push for the [web build](#the-web-build-and-web_app_url) — what reaches an iPhone home-screen app. The base64url public key `npx web-push generate-vapid-keys` prints. **All three VAPID variables or none**: a partial set is refused at boot. See [Web Push](#web-push-for-the-web-build). |
| `VAPID_PRIVATE_KEY` | no | unset | The private key from the same command. Never echoed in a boot error. |
| `VAPID_SUBJECT` | no | unset | A `mailto:` address or a public `https://` URL. Anything else — `http://`, `localhost`, a bare email — is refused at boot, because Apple's push service rejects it and every iPhone would silently never ring. |

Compose-only variables, read by `docker-compose.prod.yml` rather than by the API:

| Variable | Required | Default | What it does |
|---|---|---|---|
| `POSTGRES_PASSWORD` | **yes** | — | The `homy` database role's password. **Must be URL-safe** — it is pasted into `DATABASE_URL`. Use `openssl rand -hex 24`. It is read only when the volume is first created; changing it later does nothing until you `ALTER ROLE`. |
| `API_BIND` | no | `127.0.0.1` | Host interface the API port is published on. |
| `API_PORT` | no | `3000` | Host port the API is published on. |

Development-only variables, read by the demo seed (never present in the production image):

| Variable | Required | Default | What it does |
|---|---|---|---|
| `SEED_PASSWORD` | no | a random one per run | Password for the three demo accounts. At least 12 characters. Left unset, the seed generates one and prints it once. |

### The web build and `WEB_APP_URL`

There is no iOS build of Homy. The browser build of the same app is the iPhone version, and it is
its own container — `apps/mobile/Dockerfile.web`, built from the repository root with the API's
address as a **build** argument, because Metro inlines it:

```sh
docker build -f apps/mobile/Dockerfile.web \
  --build-arg EXPO_PUBLIC_API_URL=https://homy.example.org -t homy-web .
docker run -d -p 8080:8080 homy-web
```

It serves static files on port 8080 as an unprivileged user, maps deep links like `/q/<token>` onto
the documents the export actually wrote, and carries the "Add to Home Screen" metadata.

It is **not** in `docker-compose.prod.yml`: a web build needs a public HTTPS address and a
same-site domain to sign in at all, which is a reverse-proxy decision rather than a Compose one.
[`coolify.md`](./coolify.md) walks the whole deployment — the domain rule, the build variable, the
service worker, and what does not work in a browser (camera scanning and the widget; push works,
with [conditions](#web-push-for-the-web-build)).

Then tell the API where it lives, so a scanned sticker can reach it:

```sh
WEB_APP_URL=https://app.example.org
```

The web app and the API have to be **sibling subdomains of one registrable domain**
(`app.example.org` and `api.example.org`). better-auth's session cookie is `SameSite=Lax` with no
`Domain` attribute, and `SameSite` is judged on the registrable domain — so a sibling subdomain is
same-site and gets the cookie, while an unrelated host is cross-site and the browser drops it
silently on every request. Both must be HTTPS, because the cookie is also `Secure`.

### Push notifications

**A stack with no `EXPO_ACCESS_TOKEN` delivers no notifications.** That is the default, and it is
deliberate: `docker compose up` has to work with no third-party account. But the two deployments
look identical from the outside — the app asks for the OS permission, registers its push token, the
API accepts it, and every reminder, nudge and thank-you is composed exactly the same way. The only
difference is where the finished notification goes:

| `EXPO_ACCESS_TOKEN` | Boot line | What happens to a notification |
|---|---|---|
| unset | `Push sender: console — …` | Written to the API's own log as `[push] <kind> → <token>: <title> — <body>`. It never leaves the server. |
| set | `Push sender: expo — …` | Sent to Expo, which delivers it to the device. |

So the token is not an optional extra for unusual Expo accounts: it is the switch. Getting one is
part of [building the app](./building-mobile.md#push-notifications), because push also needs an EAS
project id compiled into the build — an app built without one never registers a device at all, and
then there is nothing to deliver to either.

To check which mode you are in without waiting for a notification:

```sh
docker compose -f docker-compose.prod.yml logs api | grep 'Push sender:'
```

### Web Push for the web build

`EXPO_ACCESS_TOKEN` only reaches the Android app. The [web build](#the-web-build-and-web_app_url) —
and so an iPhone with Homy on its Home Screen — gets standard Web Push instead, signed with a VAPID
key pair you generate yourself. No account anywhere; the browser's own push service carries it.

```sh
npx web-push generate-vapid-keys
# or, from this checkout (the API already depends on web-push):
pnpm --filter @homy/api exec web-push generate-vapid-keys
```

Put the two keys and a subject in `.env`; `docker-compose.prod.yml` passes all three through to the
API:

```sh
VAPID_PUBLIC_KEY=<public key as printed>
VAPID_PRIVATE_KEY=<private key as printed>
VAPID_SUBJECT=mailto:you@example.org
```

With plain `docker run`, pass the same three as `-e VAPID_PUBLIC_KEY=… -e VAPID_PRIVATE_KEY=… -e
VAPID_SUBJECT=…`. Then `up -d` again and check the boot line:

```sh
docker compose -f docker-compose.prod.yml logs api | grep 'Web push:'
# Web push: vapid — VAPID keys are set (subject mailto:you@example.org), …   ← on
# Web push: off — VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY and VAPID_SUBJECT are not set, …
```

All three or none; a partial set, a key that is not one, or a subject that is not `mailto:` or a
public `https://` URL stops the API at boot with `Invalid environment: VAPID_…` — the exact messages
are in [`coolify.md`](./coolify.md#invalid-environment-vapid_-at-boot). Rotating the pair is safe
but makes every browser re-subscribe the next time it opens the app. iPhone-specific conditions
(iOS 16.4+, opened from the Home Screen) are in
[`coolify.md` § 5](./coolify.md#notifications-on-an-iphone).

## Reverse proxy, TLS and `TRUST_PROXY`

Homy speaks plain HTTP. Put a reverse proxy in front of it for TLS. Anything works — Caddy, nginx,
Traefik — as long as it does three things:

1. Terminates TLS and forwards to `127.0.0.1:3000`.
2. Appends the client's address to `X-Forwarded-For`.
3. Is the **only** way to reach the API. Close port 3000 to the network, or leave `API_BIND` on
   loopback, which does that for you.

Then set, in `.env`:

```sh
PUBLIC_URL=https://homy.example.org
TRUST_PROXY=true
```

`PUBLIC_URL` must be the public HTTPS address: QR stickers printed under a different one keep
pointing at the old address, and sessions are signed against it.

### Live updates (server-sent events)

Open apps stay in sync through a long-lived `GET /trpc/realtime.events` stream
(`text/event-stream`). The API sends `X-Accel-Buffering: no` and `Cache-Control: no-transform` and
pings every 10 seconds, so Caddy, Traefik and a default nginx pass it through as-is. If your proxy
is configured by hand, make sure it:

- does not buffer or compress `text/event-stream` responses (nginx: `proxy_buffering off;` if you
  override the header, and leave `gzip` off for that type);
- keeps idle upstream connections open for longer than 10 seconds (nginx `proxy_read_timeout`,
  default 60s, is fine).

When the stream cannot connect, nothing breaks: the apps still refresh when they come back to the
foreground, they just stop updating live while open.

### What `TRUST_PROXY` actually decides

Every rate limit in the API — better-auth's sign-in limiter and the household-join limiter — keys
on one client address. `TRUST_PROXY` decides where that address comes from.

- `false` (default): forwarding headers are ignored completely and the TCP peer address is used.
  Correct whenever the API is reachable directly. A client can then neither dodge a limit by
  rotating `X-Forwarded-For` nor drop every user into one shared bucket by sending a multi-valued
  one. **Inside Docker the peer address is the bridge gateway**, not the client: every request
  arriving through a published port looks like it came from the same address, so the whole
  household shares one rate-limit bucket. That is safe (nobody can forge their way out of it) but
  it means one person hitting a limit blocks everybody until it expires.
- `true`: **exactly one** reverse proxy hop is assumed, and only the **rightmost** entry of
  `X-Forwarded-For` is read — that is the one your proxy wrote, and everything a client can forge
  stays to its left. Brackets and a trailing port are stripped, so the `1.2.3.4:5678` and
  `[2001:db8::1]:443` forms are understood. If the rightmost entry still does not parse, the socket
  peer is used and never an entry further left.

**Two hops are not supported.** With a CDN in front of your own proxy, the rightmost entry is your
proxy, not the client, and every visitor collapses into one rate-limit bucket. Terminate at one
hop, or accept that the limits become global.

IPv6 clients are keyed on their /64 prefix rather than the full address, because one subscriber
owns that whole prefix and can pick a fresh address inside it per connection. IPv4 is keyed whole.

Turning `TRUST_PROXY` on while the API is also reachable directly is the one genuinely dangerous
setting here: anyone who can open a socket to it can then claim any address they like.

## Backups and restore

Everything lives in one named volume, `homy-prod_homy-db-data`. Two ways to back it up; the first
is the one to automate.

### Logical dump (verified)

```sh
docker compose -f docker-compose.prod.yml exec -T db \
  pg_dump -U homy -Fc homy > "homy-$(date +%F).dump"
```

Restore into an empty database:

```sh
docker compose -f docker-compose.prod.yml exec -T db \
  psql -U homy -d postgres -c 'CREATE DATABASE homy_restored OWNER homy'
docker compose -f docker-compose.prod.yml exec -T db \
  pg_restore -U homy -d homy_restored --no-owner < homy-2026-09-20.dump
```

To restore over the live database, stop the API first so nothing writes underneath you:

```sh
docker compose -f docker-compose.prod.yml stop api
docker compose -f docker-compose.prod.yml exec -T db psql -U homy -d postgres \
  -c 'DROP DATABASE IF EXISTS homy WITH (FORCE)' -c 'CREATE DATABASE homy OWNER homy'
docker compose -f docker-compose.prod.yml exec -T db pg_restore -U homy -d homy --no-owner < homy-2026-09-20.dump
docker compose -f docker-compose.prod.yml start api
```

A dump is not a backup until you have restored it once. Restore into `homy_restored` and count your
rows before you rely on it.

### Volume snapshot

Stop both services first — copying a running Postgres data directory produces a file that looks
fine and is not:

```sh
docker compose -f docker-compose.prod.yml down
docker run --rm -v homy-prod_homy-db-data:/data -v "$PWD:/backup" alpine \
  tar czf /backup/homy-db-volume.tar.gz -C /data .
docker compose -f docker-compose.prod.yml up -d
```

## Upgrades and migrations

```sh
git pull
docker compose -f docker-compose.prod.yml up --build -d
```

That is the whole procedure. Migrations are applied by the API itself on boot, from the SQL
committed in `apps/api/drizzle`, under a Postgres advisory lock held on its own connection — so two
instances starting against the same database do not both run them. A boot with nothing to apply is
a no-op and costs a few milliseconds.

**Take a dump before an upgrade.** Migrations are forward-only; there is no `down`.

There is no rolling upgrade: `up --build -d` replaces the API container. Expect a few seconds of
downtime while the new one boots and migrates.

### How reproducible a rebuild is

The npm side is pinned hard. The API image installs from the committed `pnpm-lock.yaml`, and the
build contains a guard that fails if its in-build pruning pass ever resolves a package the
committed lockfile does not pin — so an image built today and one built next year install the same
tarballs, by hash.

The **base images are not pinned**, deliberately. `node:22-alpine` and `postgres:17-alpine` are
moving tags: a rebuild picks up Alpine and Node security patches without you asking, which for a
machine sitting in somebody's house is the right default. The cost is that two rebuilds months
apart are not byte-identical.

If you would rather freeze them, replace the tags with digests. These are the ones this
documentation was written against — verify them yourself with
`docker image inspect <image> --format '{{index .RepoDigests 0}}'` rather than trusting a document:

```
node@sha256:c610fcdfb1d5b4740dd70c284ed3cb16bb857e0f7166196e36a5501df7a3aa32
postgres@sha256:f02121de6f74d30d8a94cd1d9584125e2178d7e6c377d8130112d4e52d867995
```

Pinning means you own the patching. Put a reminder in your calendar.

## The demo seed

`pnpm --filter @homy/api seed` fills a **development** database with a household called "Casa
Demo": three people, weeks of chore history, tasks, passes and kudos. It exists to make the UI
worth looking at, and it writes accounts whose password you know.

**It is not in the production image.** `apps/api/src/seed` is deleted during the build, and the
build fails if that directory ever survives. `docker exec … seed` on a production container cannot
work, which is the point: it would inherit the production `DATABASE_URL`.

Its own guards, in the order they refuse:

- `NODE_ENV=production` → refused.
- `PUBLIC_URL` is not a loopback address (`localhost`, `127.0.0.1`, `[::1]`) → refused. There is no
  override flag. A demo belongs on the machine you are sitting at.
- The database holds accounts the demo did not create → refused, unless you pass
  `--allow-existing-users`.
- `SEED_PASSWORD` shorter than 12 characters → refused. Unset, a random password is generated for
  that run and printed once when it finishes; it is stored nowhere else.
- `--reset` deletes only a household that is named "Casa Demo" *and* whose every membership row
  ever belonged to a demo email, and it decides and deletes in one transaction.

Running it against the development stack:

```sh
docker compose up -d db          # the development database, project `homy`
DATABASE_URL=postgres://homy:homy@localhost:54329/homy \
BETTER_AUTH_SECRET=<32+ characters> \
PUBLIC_URL=http://localhost:3000 \
SEED_PASSWORD=<12+ characters> \
  pnpm --filter @homy/api seed --reset
```

## Troubleshooting

**Compose refuses to start and names a variable.** That is the intended behaviour for a missing
`POSTGRES_PASSWORD`, `PUBLIC_URL` or `BETTER_AUTH_SECRET`. Put it in `.env` beside
`docker-compose.prod.yml`.

**`api` restarts in a loop with `TypeError: Invalid URL` / `code: 'ERR_INVALID_URL'`.** Your
`POSTGRES_PASSWORD` contains a character that is not URL-safe — almost always a `/` from
`openssl rand -base64`. The stack trace ends at `pg-connection-string`; the password itself is
redacted from it.

- **Fresh install, no data yet:** generate a URL-safe password and start over. The old one is baked
  into the volume, so the volume has to go:
  ```sh
  docker compose -f docker-compose.prod.yml down -v
  # edit .env: POSTGRES_PASSWORD=$(openssl rand -hex 24)
  docker compose -f docker-compose.prod.yml up --build -d
  ```
- **You already have data you want to keep:** `POSTGRES_PASSWORD` is only read the first time the
  volume is initialised. Editing `.env` afterwards changes `DATABASE_URL` but not the role, and the
  API then fails with `password authentication failed for user "homy"` instead. Change the role
  itself, using the password Postgres still has:
  ```sh
  docker compose -f docker-compose.prod.yml stop api
  docker compose -f docker-compose.prod.yml exec -T db \
    psql -U homy -d homy -c "ALTER ROLE homy WITH PASSWORD 'your-new-url-safe-password'"
  # put the same value in .env, then:
  docker compose -f docker-compose.prod.yml up -d
  ```

**`api` exits immediately with `password authentication failed for user "homy"`.** Same cause as
the second case above: `.env` and the volume disagree. `ALTER ROLE`, or `down -v` if the data is
expendable.

**`api` exits immediately with something else.** Read
`docker compose -f docker-compose.prod.yml logs api`. A configuration error prints
`Invalid environment: <variable>: <what is wrong>`, followed by Node's stack trace for the throw —
the first line is the one that matters. It is thrown before the server binds, deliberately, so a
misconfigured deployment fails at boot rather than at somebody's first sign-in.

**`api` never becomes healthy.** The healthcheck calls `/health` inside the container every 15 s
after a 30 s grace period. If the log shows the listening line but the check fails, something is
remapping `PORT`; the check reads the same variable the server does.

**The app says it cannot reach your home server.** From the phone, open `PUBLIC_URL/health` in a
browser. If that fails it is networking, not Homy. If it works and the app still fails, the app was
built with a different `EXPO_PUBLIC_API_URL` — see [`building-mobile.md`](./building-mobile.md).

**Sign-in from a browser fails with a CORS or origin error.** The browser's origin has to be in
`TRUSTED_ORIGINS` (exact, including scheme and port) or be `PUBLIC_URL` itself. For the local web
preview that is `TRUSTED_ORIGINS=http://localhost:8099`.

**No notifications arrive on any phone.** Check the boot line first:
`docker compose -f docker-compose.prod.yml logs api | grep 'Push sender:'`.

- `Push sender: console` means `EXPO_ACCESS_TOKEN` is not set. Nothing is being delivered; the
  notifications are in the same log, as `[push] …` lines. Set the token and restart the API — see
  [Push notifications](#push-notifications).
- `Push sender: expo` and still nothing: the app itself may never have registered a device. That
  needs an EAS project id in the build and the OS permission granted on the phone — both are in
  [`building-mobile.md`](./building-mobile.md#push-notifications).
- **Only the web app gets nothing:** that is the other path. Check
  `docker compose -f docker-compose.prod.yml logs api | grep 'Web push:'` and see
  [Web Push for the web build](#web-push-for-the-web-build). The development preview
  (`expo start --web`) never registers the service worker, so it never gets push either way.

**`too many requests` on sign-in or join.** The limiters are working. They are in-memory, so
restarting the API clears them. Note that behind Docker every client shares the bridge gateway's
address, so one busy device can spend the whole household's budget; reading the session
(`/get-session`) has its own, far wider, budget for exactly that reason.

**Scanning a sticker opens the wrong address.** Sticker payloads are built from `PUBLIC_URL` at the
time the sticker was printed. Change the URL, reprint the stickers.

## Security notes

- Generate `BETTER_AUTH_SECRET` with `openssl rand -base64 32`. Production refuses the well-known
  placeholder strings, but it cannot refuse a bad secret you invented yourself.
- Keep `TRUST_PROXY=false` unless the API is genuinely unreachable except through exactly one
  proxy. See above.
- The database is not published to the host. Keep it that way.
- The API container runs as the unprivileged `node` user (uid 1000) with `NODE_ENV=production`.
- QR tokens are unguessable (≥96 bits) but they are capabilities printed on furniture. They are
  only usable by a signed-in member of that chore's household, and the `/q/<token>` landing page
  touches no database — scanning a stranger's cupboard reveals nothing.
- There is no password reset and no email delivery. An account whose password is lost has to be
  fixed in the database by hand.
- There are no backups unless you make them.

### Known issues an operator should know about

Recorded honestly; none is fixed in this release.

1. **Rate limiters are in-memory.** They reset on restart, they are not shared between instances,
   and the check-then-record is not atomic. One attacker with ten or more IPv4 addresses can
   exhaust the global 300-failure join budget and block household joins for ten minutes. A shared
   limiter store is on the roadmap.
2. **Two proxy hops collapse every client into one rate-limit bucket.** Only one hop is supported.
3. **`X-Forwarded-For` ending in a comma** (`"6.6.6.6,"`) resolves to `6.6.6.6` under
   `TRUST_PROXY=true`. Unreachable behind a proxy that appends its own entry, which is the only
   configuration `TRUST_PROXY=true` is for.
4. **A member removed mid-flight can still spend points.** A pass already in flight when
   `removeMember` commits succeeds afterwards, so a just-removed member can spend points and hand
   their task on once.
5. **A rotation cursor can be rewound by an undo** that follows an assignment edit, letting one
   member take two turns in a row. Sequence: log → edit to one-off → edit back to rotate → undo.
6. **Clock skew between API instances could misorder "latest log".** Single-instance deployments —
   which is what this Compose file is — are unaffected.
7. **No shutdown log line.** The API stops gracefully on SIGTERM (verified: exit code 0 in about
   half a second, with idle keep-alive connections open), but it prints nothing while doing so. A
   stop that hangs and is killed after the grace period looks the same in the log as one that did
   not.
