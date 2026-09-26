# Deploying Homy on Coolify

[Coolify](https://coolify.io) is a self-hosted platform-as-a-service: it runs on your own server,
builds your repository with Docker, and puts its own reverse proxy in front of the result with
Let's Encrypt certificates (Traefik by default; Caddy is the alternative). This page deploys three
things on it — a database, the API, and the **web build of the app**, which is how an iPhone uses
Homy at all.

**Read this first.** None of the Coolify steps below has been run against a real Coolify instance.
They are written from Coolify's own documentation and from the files in this repository, and every
field name is one you have to find in the interface yourself. What *has* been run, on Windows with
Docker Desktop 28.3.2, is the web image: `docker build`, the container, and the `curl` checks quoted
in [Troubleshooting](#troubleshooting). Treat the first deploy as the test, and expect the
[Dockerfile Location](#failed-to-read-dockerfile-open-dockerfile-no-such-file-or-directory) trap.

If you would rather run Docker Compose on a plain server, that is
[`self-hosting.md`](./self-hosting.md) and it needs no Coolify.

**Already running the database and the API on Coolify?** You do not start over:
[Already running the API? Upgrade path](#already-running-the-api-upgrade-path) is the ordered list
for adding the web app, push for the iPhone, and this release's migration to what you have.

## What you end up with

| Resource | Coolify type | Domain | Port |
|---|---|---|---|
| `homy-db` | Database → PostgreSQL 17 | none — internal only | 5432, not exposed |
| `homy-api` | Application, Dockerfile build pack | `https://api.example.org` | 3000 |
| `homy-web` | Application, Dockerfile build pack | `https://app.example.org` | 8080 |

Both domains must be **sibling subdomains of one registrable domain**. That is not a preference;
sign-in breaks otherwise, and [§4](#4-why-the-domains-have-to-be-siblings) is the whole reason.

The web app is a static bundle. It holds no secret, talks to nothing but the API, and the API stays
the only thing with a database behind it.

## Already running the API? Upgrade path

This is for a Coolify that already has `homy-db` and `homy-api` running under your own domain, and
wants the iPhone version. It adds one resource and four variables on the API; the database and
the Android app are left as they are. A fresh deployment skips this section and starts at
[Before you start](#before-you-start).

**Order matters for step 1.** This release adds a migration (`0002_web_push_subscription`, one new
table) and the API applies it the moment the new image boots. If Coolify auto-deploys on push,
pushing this release *is* the upgrade — so the backup comes before the push, not after.

1. **Back up the database.** In `homy-db` → **Backups**, take a backup now (or check the last
   scheduled one finished), or dump it from the server yourself:
   ```sh
   docker ps --format '{{.Names}}\t{{.Image}}' | grep postgres   # find the container
   docker exec <db container> pg_dump -U postgres -Fc postgres > homy-before-0002.dump
   ```
   The user and database are the ones in the internal URL from [§1](#1-the-database). Migrations
   are forward-only; this dump is the only way back.
2. **Generate a VAPID key pair**, once, on any machine with Node:
   ```sh
   npx web-push generate-vapid-keys
   ```
   (or `pnpm --filter @homy/api exec web-push generate-vapid-keys` from a checkout — the API
   already depends on `web-push`). It prints a public and a private key. Keep the private one
   somewhere safe; you will paste both into Coolify in step 4.
3. **Pick the web app's domain: a sibling of the API's.** If the API is `api.example.org`, the web
   app is `app.example.org`; if it is `homy.example.org`, `app.example.org` works too. Both must be
   under the same registrable domain and both HTTPS, or sign-in silently finds no session —
   [§4](#4-why-the-domains-have-to-be-siblings) is why. Add its DNS record now.
4. **Update the existing API resource.** In `homy-api` → **Environment Variables**, add these, all
   with **Available at Buildtime unticked**:

   | Variable | Value |
   |---|---|
   | `WEB_APP_URL` | the web app's address from step 3, e.g. `https://app.example.org` |
   | `VAPID_PUBLIC_KEY` | the public key from step 2 |
   | `VAPID_PRIVATE_KEY` | the private key from step 2 |
   | `VAPID_SUBJECT` | `mailto:you@example.org` — your address, see [§2](#environment-variables) |

   Then deploy the API from this release (push it, or **Redeploy** if it is already on the branch).
   Migration `0002` applies on boot, before the server listens. In the API's logs, confirm:
   ```
   Web push: vapid — VAPID keys are set (subject mailto:you@example.org), …
   Homy API v0.1.0 listening on http://localhost:3000
   ```
   and that `https://api.example.org/health` answers `{"status":"ok","version":"0.1.0"}`. A
   `Web push: off` line means the three variables did not reach the container; an
   `Invalid environment: VAPID_…` line means one of them is wrong — see
   [Troubleshooting](#invalid-environment-vapid_-at-boot).
5. **Create the web app resource**, exactly as [§3](#3-the-web-app) describes: **New Resource →
   Application**, this repository, Build Pack `Dockerfile`, Base Directory `/`, Dockerfile Location
   `/apps/mobile/Dockerfile.web`, Ports Exposes `8080`, Domains the address from step 3. Add one
   variable, `EXPO_PUBLIC_API_URL` = the API's public URL exactly as its `PUBLIC_URL` spells it, with
   **Available at Buildtime ticked**. Deploy.
6. **Check it from a laptop.** Open `https://app.example.org/` — the app loads. Open
   `https://app.example.org/sw.js` — a JavaScript file, not the app's 404 screen. Sign in with an
   existing account; your household is there.
7. **On the iPhone:** open `https://app.example.org` in Safari → **Share** → **Add to Home Screen**
   → **Add**. Open Homy **from that icon**, not from Safari, and sign in there. Then **Home base →
   Nudges → Ask my phone**, and allow notifications. [§5](#5-add-homy-to-an-iphone-home-screen) has
   the details and the iOS 16.4 requirement.
8. **Android phones keep the native APK.** Nothing changes for them unless you want to rebuild it;
   their push still goes through Expo and `EXPO_ACCESS_TOKEN`, untouched by any of the above.

**What changes for the people already using Homy.** Nothing on Android: same app, same pushes, same
stickers. The stickers already on the cupboards keep working and are not reprinted; the difference
is on the landing page they open — once `WEB_APP_URL` is set, a phone that is not Android is sent
to the web app's `/q/<token>` instead of a `homy://` link it cannot open, and both are offered as
buttons.

**Every update after this one** is two redeploys: the API (migrations apply themselves on boot),
then the web app. The web app also has to be **rebuilt** — Redeploy, not Restart — whenever
`EXPO_PUBLIC_API_URL` changes, because that address is inlined into the bundle at build time. See
[Upgrades](#upgrades).

## Before you start

- A Coolify instance you can add resources to, and a server it can deploy onto.
- A domain, and two `A`/`AAAA` records pointing at that server — `api.` and `app.` below. Add them
  before you ask Coolify for certificates.
- This repository reachable from Coolify: a GitHub App connection, a deploy key, or a public fork.

You do not need Node.js, pnpm or the Expo CLI anywhere. Both images build them in.

## 1. The database

**New Resource → Database → PostgreSQL**, version **17**. Postgres 17 is what
`docker-compose.prod.yml` runs and what the migrations have been applied against.

Coolify generates the password and shows you two connection strings. Take the **internal** one — it
resolves only on Coolify's own Docker network, which is exactly where the API lives:

```
postgres://postgres:<generated>@<resource-name>:5432/postgres
```

Do not give the database a public domain or an exposed port. Nothing outside Coolify needs to reach
it, and `docs/self-hosting.md` keeps it unpublished for the same reason.

Then open its **Backups** tab and schedule one. Coolify runs `pg_dump` on a cron of your choosing
and can keep the dumps locally or push them to S3.

> A dump is not a backup until you have restored it once. The restore procedure is in
> [`self-hosting.md`](./self-hosting.md#backups-and-restore) — it is `pg_restore` either way, and
> restoring into a *second* database and counting rows is the part people skip.

## 2. The API

**New Resource → Application**, pointed at this repository. Then, in **General**:

| Field | Value |
|---|---|
| Build Pack | `Dockerfile` |
| Base Directory | `/` |
| Dockerfile Location | `/apps/api/Dockerfile` |
| Ports Exposes | `3000` |
| Domains | `https://api.example.org` |

**Base Directory `/` is not the default and it matters.** The API image installs from the root
`pnpm-lock.yaml` and copies `packages/domain`, so the build context is the repository root even
though the Dockerfile is three levels down. Setting the base directory to `/apps/api` gives you a
build that cannot find the lockfile.

### Environment variables

| Variable | Value | Available at Buildtime |
|---|---|---|
| `DATABASE_URL` | the internal URL from §1 | **no** |
| `BETTER_AUTH_SECRET` | `openssl rand -base64 32` | **no** |
| `PUBLIC_URL` | `https://api.example.org` | **no** |
| `TRUST_PROXY` | `true` | **no** |
| `WEB_APP_URL` | `https://app.example.org` | **no** |
| `EXPO_ACCESS_TOKEN` | optional — see below | **no** |
| `VAPID_PUBLIC_KEY` | optional — see [Web Push](#web-push-for-the-web-app-vapid) | **no** |
| `VAPID_PRIVATE_KEY` | optional — same | **no** |
| `VAPID_SUBJECT` | optional — same, e.g. `mailto:you@example.org` | **no** |

**Leave "Available at Buildtime" unticked on every one of them.** A build-time variable is passed
to `docker build` as a build argument, and a build argument is recorded in the image's own history —
`docker history` prints it back. The API reads all nine at boot, from the container's environment,
so none of them has any reason to be in the build — least of all a private signing key. (The *web* app in §3 is the opposite case, and
the reason is the same one seen from the other side.)

Three of them deserve a sentence:

- **`PUBLIC_URL`** is printed into every QR sticker and is the base URL better-auth signs into
  session cookies. Change it later and the stickers already on your cupboards point at the old
  address — there is no fix but reprinting.
- **`TRUST_PROXY=true`** because Coolify's proxy is exactly the one reverse proxy hop the API
  supports. Read the [Cloudflare warning](#one-proxy-hop-only) before you turn on an orange cloud.
- **`WEB_APP_URL`** is what makes §3 worth deploying. It is optional: leave it unset and the API
  behaves exactly as it does with no web build at all. Set it and two things change — the web app's
  origin joins the CORS and better-auth allow-lists automatically (so it does *not* also belong in
  `TRUSTED_ORIGINS`), and a scanned sticker offers the browser as well as the app.

`EXPO_ACCESS_TOKEN` is the switch that turns push delivery on **for the Android app**. Without it
the API still composes every notification and writes it to its own log as a `[push] …` line;
nothing reaches a phone. It has nothing to do with the web app, which gets its notifications
through the three VAPID variables instead — so an iPhone-only household needs those and not the
token. Details in [`self-hosting.md`](./self-hosting.md#push-notifications).

### Web Push for the web app (VAPID)

The web app — and so the iPhone — receives notifications through standard Web Push, which the API
signs with a VAPID key pair of your own. No third-party account is involved: the browser's own
push service (Apple's, Google's, Mozilla's) carries the message.

Generate the pair once:

```sh
npx web-push generate-vapid-keys
# or, from a checkout of this repository:
pnpm --filter @homy/api exec web-push generate-vapid-keys
```

and set all three variables on the API:

- **`VAPID_PUBLIC_KEY`** and **`VAPID_PRIVATE_KEY`** — the two keys, pasted exactly as printed.
  The public one is handed to every browser that subscribes; the private one signs every message
  and belongs nowhere but this variable.
- **`VAPID_SUBJECT`** — how push services can reach whoever runs the server: a `mailto:` address
  (`mailto:you@example.org`) or a public `https://` URL. Apple's push service rejects anything else,
  `localhost` included, and every iPhone would then simply never ring — so the API refuses it at
  boot instead.

**All three or none.** None leaves web push off and the API exactly as it was; a partial set is a
typo and the API refuses to boot. The boot log says which one you have, in one line beside the
`Push sender:` line:

```
Web push: vapid — VAPID keys are set (subject mailto:you@example.org), so the web app can subscribe …
Web push: off — VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY and VAPID_SUBJECT are not set, …
```

With it off the app does not pretend: its notification screen says "This Homy server does not send
nudges to browsers."

**Rotating the keys is allowed, but it re-subscribes everybody.** Every browser's subscription is
tied to the public key it was made with. After a rotation, each copy of the web app notices the new
key on its next launch, drops its old subscription, and makes a new one — nobody has to do
anything, but a phone that is not opened gets nothing until it is. Do not rotate for fun.

The API applies its own migrations on boot, under a Postgres advisory lock, from the SQL committed
in `apps/api/drizzle`. There is no migration step to configure.

### Health check

The image carries its own `HEALTHCHECK`: it calls `/health` inside the container every 15 seconds
after a 30-second grace period and checks the status, not merely that something answered. If you
also configure Coolify's health check, point it at `/health` on port 3000 —
`{"status":"ok","version":"0.1.0"}` is a healthy answer.

## 3. The web app

The same repository, a second application. **New Resource → Application**, then:

| Field | Value |
|---|---|
| Build Pack | `Dockerfile` |
| Base Directory | `/` |
| Dockerfile Location | `/apps/mobile/Dockerfile.web` |
| Ports Exposes | `8080` |
| Domains | `https://app.example.org` |

`8080` because the image runs `nginxinc/nginx-unprivileged`, which listens there and runs as an
unprivileged user throughout rather than starting as root to bind port 80. The port is fixed in
`apps/mobile/web-server/nginx.conf`; it is deliberately not an environment variable, because nginx
would not read one and a port that can be set in two places is a port that disagrees with itself.

Base Directory is `/` for the same reason as the API: the build installs from the root lockfile and
reads `packages/domain`.

### One environment variable, and it is a build variable

| Variable | Value | Available at Buildtime |
|---|---|---|
| `EXPO_PUBLIC_API_URL` | `https://api.example.org` | **yes — tick it** |

This one is the exception. Metro **inlines** `EXPO_PUBLIC_*` into the JavaScript bundle while it
builds; the finished bundle contains the string and never looks at the environment again. So:

- Tick **Available at Buildtime**, or the build fails. `Dockerfile.web` refuses to continue without
  it, in its first step, and says so:
  ```
  ERROR: EXPO_PUBLIC_API_URL is required and was not passed.
  ```
  That is deliberate. The app's fallback is `http://localhost:3000`, which on a phone means the
  phone itself — a deployment that looks healthy from the outside and reaches nothing.
- **Changing it requires a rebuild, not a restart.** Coolify's Redeploy rebuilds the image, which is
  what you want; restarting the container serves the same bundle with the same address baked in.

It must be the API's address exactly as `PUBLIC_URL` spells it, scheme and host and all. The app
signs in against `EXPO_PUBLIC_API_URL/api/auth`, and better-auth issues the session cookie for
whatever host `PUBLIC_URL` names.

### What the image serves

`expo export --platform web` pre-renders one HTML document per route, and nginx serves them with
three rules worth knowing about:

- **Deep links work.** A dynamic route is exported under its *pattern* — `q/[token].html`, not one
  file per token — so a plain static server 404s on `/q/<token>`, the one URL printed on furniture.
  `nginx.conf` maps each pattern to its file. Adding a dynamic route to the app means adding a line
  there, and the image build refuses to finish if the two lists disagree.
- **Unknown paths get the app's own 404 screen, with a 404 status.** Not a soft 200.
- **Content-hashed assets are cached for a year and marked `immutable`; every document, the web
  manifest, the icons and the service worker are `no-cache`** — stored by the browser but
  revalidated, so a phone never holds an `index.html` naming a bundle that is no longer on disk.

### The service worker

The export ships a hand-written service worker, `apps/mobile/public/sw.js`, served as `/sw.js` with
`Cache-Control: no-cache` and `application/javascript` from its own `location` in `nginx.conf`. The
production build registers it on first load; the development server (`expo start --web`) never
does. It exists because a home-screen launch should draw from the phone instead of waiting on a 9 MB
bundle, because it is where Web Push arrives, and because a browser that wants a worker before it
offers to install a site finds one.

What it caches, and what it never does:

- **Pages: network first.** Every launch fetches a fresh document, so a deploy is visible as soon as
  it lands. The copy it keeps is served only when the network is gone.
- **`/_expo/static/` and `/assets/`: cache first.** Those names carry a hash of their contents, so a
  cached copy is never stale, only unused. Both caches are capped, and a new worker version deletes
  the old ones.
- **Never:** the API, sign-in, anything on another origin, and anything that is not a `GET`. Those
  answers belong to a person and a session; caching one would show somebody yesterday's chores, or
  somebody else's.

The manifest (`apps/mobile/public/manifest.webmanifest`) carries the rest of what a browser reads
when it offers to install: `id`, `scope`, `start_url`, `display: standalone`, and a maskable icon
beside the plain ones.

There is no `Content-Security-Policy`, on purpose: the app fetches a cross-origin API, loads fonts
from its own origin, and opens a real window for the printable sticker sheet. A policy covering
those three has to be verified in a browser against a live API, and that has not been done here. A
CSP that is wrong is not a weaker CSP, it is a blank screen — and one that does not allow `/sw.js` as a
worker (`worker-src 'self'`) quietly breaks the service worker, and with it Web Push. `nosniff`, `X-Frame-Options: DENY`,
`Referrer-Policy` and a `Permissions-Policy` that closes camera, microphone and geolocation *are*
set, and all four were checked against the running container.

## 4. Why the domains have to be siblings

`api.example.org` and `app.example.org`. Not `homy-web.some-other-host.dev` and
`api.example.org` — that combination cannot sign in, and the symptom is a sign-in that appears to
succeed and then finds no session.

better-auth sets its session cookie with the defaults Homy does not override
(`apps/api/src/auth/auth.ts` configures `ipAddress` and `disableOriginCheck` and nothing else about
cookies): `HttpOnly`, `Secure`, `Path=/`, **`SameSite=Lax`**, and no `Domain` attribute — so the
cookie belongs to the API's host alone.

`SameSite` is decided on the *registrable domain*, not the origin. A request from
`app.example.org` to `api.example.org` is cross-origin but **same-site**, and `Lax` sends the
cookie. A request from an unrelated host is cross-site, and `Lax` does not — the browser drops it
silently, on every request, with no console error worth finding.

Two consequences:

- **Both must be HTTPS.** The cookie is `Secure` whenever `PUBLIC_URL` is an `https://` URL, and a
  `Secure` cookie is not sent over plain HTTP. Coolify issues the certificates; just do not skip
  them for the web app because "it is only static files".
- **The web app is a browser client, so it needs an origin allow-list entry.** Setting
  `WEB_APP_URL` on the API does that on its own. If you set `TRUSTED_ORIGINS` as well, list exact
  origins: a value containing `*` is refused at boot, in every environment, deliberately.

### One proxy hop only

`TRUST_PROXY=true` tells the API to believe exactly one appending reverse proxy and to read only the
**rightmost** entry of `X-Forwarded-For` — the one Coolify's proxy wrote, with everything a client
can forge to its left.

**Putting Cloudflare's orange cloud in front of Coolify adds a second hop.** The rightmost entry
becomes Coolify's own proxy, every visitor collapses into one rate-limit bucket, and one person
hitting the sign-in limiter blocks the household until it expires. It is not a security hole — the
limits get *stricter*, not looser — but it is a support call. Either terminate at one hop, or accept
that the rate limits are global. This is a known limitation, recorded in
[`self-hosting.md`](./self-hosting.md#what-trust_proxy-actually-decides).

## 5. Add Homy to an iPhone home screen

There is no iOS build of Homy and there will not be one in this release
([`building-mobile.md`](./building-mobile.md)). The web app is the iPhone version.

1. Open `https://app.example.org` in **Safari**. Newer iOS versions let other browsers add to the
   Home Screen too, but Safari is the path this guide describes and the one Apple documents.
2. Tap the **Share** button, then **Add to Home Screen**.
3. It will offer the name **Homy** and the app's own icon. Tap **Add**.
4. Open Homy **from the new icon** and sign in there — see below for why that is a separate
   sign-in.

Launched from that icon, Homy opens without Safari's address bar, on its own paper-coloured
background, and keeps its session the way a tab does. What makes the difference is
`apps/mobile/app/+html.tsx` and `apps/mobile/public/manifest.webmanifest`: a 180 × 180
`apple-touch-icon`, `display: standalone`, and the app's `#F7F1DF` as both theme and background
colour. Without them, "Add to Home Screen" gives you a bookmark with a screenshot for an icon.

**This has never been done on a real iPhone.** The tags are confirmed present in the exported
`index.html`, and the manifest and the icon are confirmed served by the container with the right
content types — that is as far as a Windows machine can check it. The status bar style is set to
`default` (dark text on light), matching what the native app asks for; `black-translucent` is the
better-looking option and needs safe-area insets verified on a device first.

### Notifications on an iPhone

iOS gives Web Push only to a site added to the Home Screen and opened from there, on **iOS 16.4 or
later**. A Safari tab gets no notifications at all, whatever you tap. So:

- **In a Safari tab**, the app does not offer a prompt that cannot work. Its **Nudges** screen says
  instead: "On an iPhone, nudges only reach Homy from the Home Screen. Tap Share, then Add to Home
  Screen, and open Homy from there." The onboarding primer says the same in its own words.
- **From the home-screen icon**, the prompt appears only when you tap for it — **Home base → Nudges
  → Ask my phone**, or **Yes, nudge me** on the onboarding primer. Safari refuses a permission
  prompt that no tap asked for, and the app never asks on launch.
- **Said no once?** A web page cannot ask again or open settings for you. Change it in the iPhone's
  **Settings → Notifications → Homy**.
- The server needs the three VAPID variables ([§2](#web-push-for-the-web-app-vapid)). Without them
  the screen says "This Homy server does not send nudges to browsers."

The home-screen app and Safari keep **separate sessions**: iOS gives a home-screen web app its own
storage, so signing in once in Safari does not sign in the icon, and the other way round. That
matters for stickers, below.

**Real delivery to an iPhone has not been verified.** The subscribe, register and send paths are
unit-tested on both sides and the worker is confirmed served; no notification has been seen to
arrive on a device.

Android phones can install the same page from Chrome's **Add to Home screen**, but a native APK is
the better deal there — it has the widget, the launcher shortcuts, and the camera scanner, and its
push goes through Expo.

## 6. What does not work in a browser

Each "no" here is a deliberate absence with a file behind it, not a bug. The app says so on screen
rather than offering a button that does nothing.

| | In the browser | Where it is decided |
|---|---|---|
| Push notifications | **Yes, with conditions.** The API needs the three VAPID variables ([§2](#web-push-for-the-web-app-vapid)); an iPhone needs iOS 16.4+ and Homy opened from the Home Screen ([§5](#notifications-on-an-iphone)). Otherwise the Nudges screen says which of the two is missing. | `src/lib/push.web.ts` (subscribe with the API's key, register with the API) and `public/sw.js` (show it, route the tap). `expo-notifications` is still not in the web bundle. |
| Camera QR scanning | **No.** The scan screen says it runs in a browser and offers the code typed by hand instead — which is also printed under every sticker. The iPhone's own Camera app does read a sticker, but it opens the link in **Safari**, whose session is separate from the home-screen app's ([§5](#notifications-on-an-iphone)), so you may have to sign in there once. | `src/features/scan/camera-scanner.web.tsx`. Decoding a QR in a browser needs `BarcodeDetector`, which one engine implements; the owner decided against it for this release. |
| Home-screen widget, launcher shortcuts | **No.** A browser tab has no launcher icon to long-press. | `src/lib/home-screen.web.ts`, which also keeps `react-native-android-widget` out of the web bundle. |
| Offline use | **Partly.** The service worker keeps the app shell and its assets, so a home-screen launch is fast and a screen you have already opened can open with no signal — though its data still has to come from
the API, which is never cached (a screen you have not opened falls back to the home document, and
that has not been checked to render cleanly). A log made with no network is still lost rather than queued — on a device too. | `public/sw.js` ([§3](#the-service-worker)); the queue is out of MVP, [`roadmap.md`](./roadmap.md) → "Offline queue". |
| Printing the sticker sheet | **Yes, and better than on a device.** The browser is where printing actually happens — the native app has no print API and points you here. | `src/features/stickers/print-sheet.web.ts` |
| Everything else | **Yes.** Every screen renders: logging, chores, points, passes, the activity feed, stats, households, settings, both languages. | — |

So an iPhone household gets the whole app, notifications included, except camera scanning inside the
app and the widget — and gets printing that an Android phone does not.

## Lines to add to `.env.example`

`WEB_APP_URL` and the three VAPID variables are what this feature added to the API, and
`.env.example` is the file that lists them for a Compose deployment. It has not been updated
automatically — add these two blocks by hand, the first next to `TRUSTED_ORIGINS`, the second next
to `EXPO_ACCESS_TOKEN`:

```sh
# Where the web build of the app is hosted, when it is hosted at all — e.g.
# https://app.example.org. Optional: empty behaves exactly like no web build.
# Its origin is trusted for CORS and for auth on its own, so it does not belong
# in TRUSTED_ORIGINS as well. A wildcard host is refused at boot. With it set, a
# scanned sticker offers the browser to every phone that cannot open `homy://`.
WEB_APP_URL=
```

```sh
# Web Push for the web build — what reaches an iPhone home-screen app. Optional,
# and all three or none: a partial set is refused at boot. Generate the pair
# with `npx web-push generate-vapid-keys`. The subject is a mailto: address or
# a public https:// URL; Apple rejects anything else, localhost included.
# Rotating the keys makes every browser re-subscribe on its next launch.
VAPID_PUBLIC_KEY=
VAPID_PRIVATE_KEY=
VAPID_SUBJECT=
```

`docker-compose.prod.yml` already passes all four through (`WEB_APP_URL: ${WEB_APP_URL:-}` and the
same shape for each VAPID variable), so a Compose deployment needs nothing else.

## Troubleshooting

### `failed to read dockerfile: open Dockerfile: no such file or directory`

**Dockerfile Location is not set, or was not saved.** This is the first thing that goes wrong, on
both applications, and it has been seen for real. Neither image is called `Dockerfile` and neither
sits at the repository root, so a Coolify application left on the default looks in the wrong place
and says so in exactly those words.

Set **Dockerfile Location** to `/apps/api/Dockerfile` or `/apps/mobile/Dockerfile.web`, with the
leading slash, press **Save**, and check that the field still holds the value after the page
reloads. Then redeploy.

### The web build fails with `EXPO_PUBLIC_API_URL is required and was not passed`

The variable exists but **Available at Buildtime** is unticked, so it reaches the container and not
the build. Tick it and redeploy. See [§3](#one-environment-variable-and-it-is-a-build-variable).

### The web app loads and every request fails, or sign-in never sticks

Three candidates, in the order worth checking:

1. `EXPO_PUBLIC_API_URL` was wrong when the image was built. It is baked in — open the browser's
   network tab and read the host the failing requests actually went to. Fix the variable and
   **rebuild**.
2. The two domains are not siblings, or one of them is not HTTPS. See
   [§4](#4-why-the-domains-have-to-be-siblings). The tell is a sign-in that returns 200 and a
   session that is immediately absent.
3. `WEB_APP_URL` is not set on the API, so the web app's origin is not in the CORS allow-list. The
   browser reports it as a CORS error; the app reports it as "Homy cannot reach your home server",
   which is a CORS refusal wearing a friendly coat.

### A deep link 404s: `/q/<token>` or `/log/<choreId>`

That is the failure the nginx map exists to prevent, so if you see it the image is not the one this
repository builds — an old tag, or a build from a fork whose `nginx.conf` lost a line. Check it
against a container of your own:

```sh
docker build -f apps/mobile/Dockerfile.web \
  --build-arg EXPO_PUBLIC_API_URL=https://api.example.org -t homy-web .
docker run -d --name homy-web -p 8080:8080 homy-web

curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:8080/q/abc        # 200
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:8080/log/abc      # 200
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:8080/nope/nope    # 404
curl -sI http://127.0.0.1:8080/manifest.webmanifest | grep -i content-type  # manifest+json

docker rm -f homy-web
```

Those four are the checks that were actually run, and they pass on the image this repository builds.

### A scanned sticker opens a dead end on an iPhone

The sticker's URL is the **API's** `/q/<token>`, which serves a small landing page. With
`WEB_APP_URL` set, that page sends anything that is not Android to `<WEB_APP_URL>/q/<token>` and
shows both roads as buttons; without it, the page only knows how to open `homy://`, which no iPhone
can. Set `WEB_APP_URL` on the API and redeploy the API — the stickers themselves do not change.

### `Invalid environment: WEB_APP_URL: …` at boot

The API validates it before it listens, deliberately. Three refusals, each with its reason:

| Message | Cause |
|---|---|
| `must be an http:// or https:// url, the address a browser opens` | It is a scheme a browser cannot open — `homy://…`, or a bare hostname. |
| `must name one exact host; a wildcard would be trusted as an origin` | The value contains `*`. better-auth reads trusted origins as *patterns*, so `https://*.example.org` would trust every subdomain to drive sign-up. |
| a URL parse error | Something that is not a URL. Empty is fine and means unset. |

### `Invalid environment: VAPID_…` at boot

The three VAPID variables are validated before the API listens. The value itself is never echoed —
one of them is a signing key, and boot errors get pasted into issues.

| Message | Cause |
|---|---|
| `VAPID_…: is missing; Web Push needs VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT together, or none of them` | Only one or two are set; the message names each missing one. Set the rest, or remove all three to turn web push off. |
| ``VAPID_PUBLIC_KEY: must be the base64url public key `npx web-push generate-vapid-keys` prints`` | Not a P-256 public key: truncated in the paste, a stray quote or space, or the two keys swapped. |
| ``VAPID_PRIVATE_KEY: must be the base64url private key `npx web-push generate-vapid-keys` prints`` | Same, for the private key. |
| `VAPID_SUBJECT: must be a mailto: address or a public https:// url (Apple refuses anything else)` | A bare email without `mailto:`, an `http://` URL, or `https://localhost`. |

### Notifications never arrive on an iPhone

In the order worth checking:

1. **Homy is open in a Safari tab**, not from the Home Screen. Only the home-screen app can get
   notifications; the Nudges screen says so. See [§5](#notifications-on-an-iphone).
2. **iOS is older than 16.4.** Web Push for home-screen apps starts there.
3. **Permission was refused.** iPhone **Settings → Notifications → Homy** — the app cannot re-ask.
4. **Web push is off on the server.** The API's boot log says `Web push: off`; the Nudges screen says
   "This Homy server does not send nudges to browsers." Set the three VAPID variables and redeploy.
5. **The subscription predates a key rotation.** It is replaced the next time the home-screen app is
   opened; until then the API's log shows `[web-push] web.push.apple.com refused a notification
   (403)` for it. Open the app once.

The Android app's pushes are a separate path (Expo, `EXPO_ACCESS_TOKEN`) and are not affected by
any of this.

### The app shows an old version after a deploy

The service worker fetches pages **network first**, so the new document is what a launch gets as
soon as the server has it — but a page already open keeps running the bundle it loaded. Reload the
tab, or on an iPhone close the home-screen app from the app switcher and open it again. If it is
still the old version after that, check in Coolify that the web app actually rebuilt from the new
commit — **Restart** serves the image it already has.

### The API restarts in a loop

Read its logs in Coolify. A configuration error prints `Invalid environment: <variable>: <what is
wrong>` before the server binds — the first line is the one that matters. Everything else in
[`self-hosting.md`'s troubleshooting](./self-hosting.md#troubleshooting) applies unchanged; the most
common one is a `DATABASE_URL` whose password is not URL-safe, which dies on
`TypeError: Invalid URL`.

## Upgrades

Coming from a Coolify that has only the database and the API? That one-off is
[Already running the API? Upgrade path](#already-running-the-api-upgrade-path). After it, every
upgrade is this section.

Push to the branch Coolify watches, or press **Redeploy**. Both applications rebuild from the
repository; the API applies any new migrations itself on boot. Deploy the API first, then the web
app. The web app must be **rebuilt** (Redeploy), never merely restarted, whenever
`EXPO_PUBLIC_API_URL` changes — the address is inside the bundle. Installed home-screen apps pick up
the new build on their next launch ([service worker](#the-service-worker)).

**Take a database dump before an upgrade.** Migrations are forward-only; there is no `down`.

The npm side of both images is pinned by the committed `pnpm-lock.yaml` — the web image installs
with `--frozen-lockfile`, so two builds of the same commit install the same tarballs by hash. The
base images (`node:22-alpine`, `nginxinc/nginx-unprivileged:alpine`) are moving tags on purpose, so
a rebuild picks up security patches without being asked. That, and Coolify rebuilding on every push,
means two deploys months apart are not byte-identical.
[How reproducible a rebuild is](./self-hosting.md#how-reproducible-a-rebuild-is) explains how to
freeze them by digest if you would rather own the patching.
