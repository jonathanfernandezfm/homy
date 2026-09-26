# Web hosting on Coolify (iPhone via the browser)

Locator: `odd/tasks/web-hosting-coolify.md` · Engram mirror: `odd/web-hosting-coolify/tasks`

## Objective

Make the Expo web build of Homy deployable as its own Coolify application, so an iPhone (no native iOS
build exists) can use Homy from Safari and from the home screen, against the API already hosted on Coolify.

## Problem / why

- Owner needs iPhone support. `docs/building-mobile.md` declares iOS out of scope, and sideloading needs a
  paid Apple account. The web build already renders every screen (`web.output: 'static'`).
- There is no build recipe for the web app: no Dockerfile, no static server config, nothing Coolify can build.
- Static export writes dynamic routes as `q/[token].html` / `log/[choreId].html`; a plain static server 404s
  on `/q/<token>` and on refresh.
- A QR sticker points at the API's `/q/<token>` landing page, which bounces into `homy://` — a dead end on a
  phone with no native app.
- No web manifest / Apple touch icon, so "Add to Home Screen" gives a Safari tab with a screenshot icon.

## Scope

In: web Docker image + server config, optional API `WEB_APP_URL` (trusted origin + QR landing fallback),
iOS home-screen metadata, Coolify/self-hosting docs. Added 2026-09-26 (owner): an installable PWA shell
(service worker + complete manifest) and standard Web Push (VAPID) so the iPhone home-screen app gets
notifications. Out: native iOS build, camera scanning on web (owner dropped it 2026-09-26), offline log
queue (roadmap), changing `web.output`.

## Constraints

- Artifacts in English. Conventional commits, no AI attribution; agents do not commit or push.
- One writer at a time. ~400 changed lines per task is advisory only.
- `EXPO_PUBLIC_API_URL` is inlined at build time — the image must take it as a required build arg and fail
  loudly when it is missing (same philosophy as `PUBLIC_URL` in the prod compose file).
- Web app and API must be same-site (sibling subdomains): better-auth cookies are `SameSite=Lax` defaults.
- Without `WEB_APP_URL` the API must behave exactly as today.
- Root `.dockerignore` is tuned for the API image; the web image needs its own
  (`<Dockerfile>.dockerignore`) rather than loosening the shared one.

## TDD

Mode: **ON** for `apps/api` and `packages/domain` (source: `odd/tasks/homy-mvp.md` § TDD, owner-delegated
2026-09-19). Runner: Vitest — `pnpm --filter @homy/api test`, `pnpm --filter @homy/domain test`.
Mobile/web: functional checks — `pnpm --filter @homy/mobile typecheck`, `pnpm lint`,
`pnpm --filter @homy/mobile test`, `pnpm --filter @homy/mobile export:web`, plus a local `docker build`
and `curl` against the running web container.

## Tasks

- [x] **W1 API: `WEB_APP_URL` (TDD)** *(`.env.example` line pending — owner, path is agent-denied)* — optional env var validated in `apps/api/src/platform/config.ts`
  (URL, trailing slash stripped, empty = unset). When set: (a) its origin joins CORS/better-auth trusted
  origins automatically; (b) `/q/:token` landing sends Android to `homy://q/<token>` as today and every
  other device to `<WEB_APP_URL>/q/<token>`, with both links visible as buttons. Unset: byte-identical
  behaviour to today. Pass it through `docker-compose.prod.yml` and document it in `.env.example`.
  Check: RED→GREEN observed, `pnpm --filter @homy/api test`, `pnpm typecheck`, `pnpm lint`.
- [x] **W2 Web image** — `apps/mobile/Dockerfile.web` (+ its `.dockerignore`, + server config): multi-stage,
  pnpm frozen install from the committed lockfile, required `EXPO_PUBLIC_API_URL` build arg,
  `expo export --platform web`, unprivileged static server, `HEALTHCHECK`, long cache for hashed assets and
  no-cache for HTML, dynamic routes (`/q/<token>`, `/log/<choreId>`, any other `[param]` route found in
  `dist`) mapped to their exported HTML, unknown paths → the exported not-found page with 404.
  Check: `docker build` succeeds from repo root; build without the arg fails with a clear message;
  container answers 200 on `/`, `/q/abc`, `/log/abc`, a hashed asset, and 404 on `/nope`.
- [x] **W3 iOS home screen** — web manifest, `apple-touch-icon` (180×180 from the existing app icon),
  `apple-mobile-web-app-capable` / status-bar / title / theme-color meta via the Expo Router HTML root.
  Check: tags present in exported `index.html`, manifest and icon served by the W2 container,
  typecheck + lint + mobile tests green.
- [x] **W4 Docs** — `docs/coolify.md` (database, API, web app: exact Coolify settings, env vars, same-site
  domains, `WEB_APP_URL`, what does not work on web, Add to Home Screen); link it from `README.md`,
  `docs/self-hosting.md` (env reference + `WEB_APP_URL`), `docs/building-mobile.md` (iOS note).
  Check: structural readback; every command/setting in the doc matches the files from W1–W3.
- [x] **W5 PWA shell** — a hand-written service worker served from the web root (`/sw.js`, no-cache,
  correct CSP/`worker-src`), registered from the web build only; caches the app shell and hashed assets
  so a home-screen launch is fast; never caches API responses or HTML across deploys (network-first for
  navigations, cache-first for immutable hashed assets, old caches purged on activate). Manifest
  completed for installability (`id`, `scope`, `start_url`, `display: standalone`, icons incl. maskable).
  Check: mobile typecheck/lint/tests; W2 container serves `/sw.js` with no-cache; exported index registers it.
- [x] **W6 Web Push — API (TDD)** — optional `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` / `VAPID_SUBJECT`
  (all-or-none, validated at boot); table + migration for web push subscriptions (endpoint unique, keys,
  user, created); authenticated subscribe / unsubscribe routes and an authenticated query exposing the public key
  (`null` when unset); the notification fan-out sends to Expo tokens and web subscriptions
  alike; `404`/`410` from a push service deletes the subscription; unset VAPID = today's behaviour.
  Check: RED→GREEN observed, `pnpm --filter @homy/api test`, `pnpm typecheck`, `pnpm lint`.
- [x] **W7 Web Push — web app** — `push.web.ts` implements permission + `PushManager.subscribe` with the
  API's public key and registers/unregisters with the API; the service worker shows the notification and
  routes a tap through the same payload → route mapping as native; iOS only offers it when running as an
  installed home-screen app (explain "Add to Home Screen" otherwise). Check: mobile typecheck/lint/tests,
  export, container smoke.
- [x] **W8 Docs + update guide** — `docs/coolify.md` gains VAPID setup (key generation command), the
  service worker/push rows in "what does not work", and an "updating an existing deployment" section
  (API already running: redeploy API with new env → migration → add web app). Check: structural readback
  against W5–W7 files.

## Acceptance criteria

1. `docker build -f apps/mobile/Dockerfile.web --build-arg EXPO_PUBLIC_API_URL=… .` from the repo root yields
   an image that serves the app, including deep-linked dynamic routes.
2. With `WEB_APP_URL` set, a non-Android device scanning a sticker reaches the web app's `/q/<token>`.
3. With `WEB_APP_URL` unset, API behaviour and tests are unchanged.
4. Full `pnpm typecheck && pnpm lint && pnpm test` green.
5. A Coolify operator can deploy DB + API + web from `docs/coolify.md` alone.

## Progress / evidence

- 2026-09-22: feature document created.
- 2026-09-22: **W1 done except `.env.example`** (agents are denied read/write on that path — owner adds the
  `WEB_APP_URL=` line by hand; wording is in `docs/coolify.md` once W4 lands). RED observed for config,
  CORS/auth origin, landing buttons and UA script; unset page pinned byte-identical. Writer:
  `pnpm --filter @homy/api test` 371 passed / 21 skipped, `pnpm typecheck` 0, `pnpm lint` 0. Parent spot
  check: api tests 371 passed. Accepted extra: a wildcard host in `WEB_APP_URL` is refused at boot —
  better-auth reads trusted origins as patterns, so `https://*.example.com` would have trusted every
  subdomain. Only the origin joins the allow-lists; the full URL (with any path) builds the `/q/` link.

- 2026-09-26: owner added W5–W8 (PWA shell + Web Push), dropped web camera scanning. W2–W4 files found
  on disk uncommitted and unticked (previous session stopped before verification).
- 2026-09-26: **W2–W4 verified** (independent verifier): `pnpm typecheck` 0, `pnpm lint` 0, `pnpm test` domain
  314/314, api 371 passed/21 skipped, mobile 652/652; `export:web` 41 routes incl. 5 dynamic; `docker build` with
  the arg OK, without it fails with the documented message; container healthy, 200 on `/`, `/q/abc`,
  `/log/abc`, hashed asset (immutable 1y), manifest, apple-touch-icon; 404 on `/nope`; meta tags present.
- 2026-09-26: **W5 done.** `public/sw.js` (hand-written; network-first navigations, cache-first hashed
  assets, capped caches, never cross-origin/non-GET/Range), `src/lib/service-worker(.web).ts`
  (`registerServiceWorker()`, `serviceWorkerRegistration(): Promise<ServiceWorkerRegistration | null>`,
  production only), nginx `location = /sw.js` no-cache, padded `icon-maskable-512.png`, export guards.
  Writer: mobile typecheck 0, lint 0, mobile tests 672/672, export has `dist/sw.js`, container `/sw.js` 200
  `application/javascript` no-cache + security headers, hashed asset still immutable. Known caveat: offline
  fallback to cached `/` for an uncached route may hit an expo-router hydration mismatch (offline only).
- 2026-09-26: **W6 done (TDD).** RED observed per group (config, SSRF/validation, router+storage on/off,
  sender+notice, fan-out). `config.webPush` (VAPID all-or-none), table `web_push_subscription` + migration
  `0002_web_push_subscription`, SSRF allow-list `WEB_PUSH_SERVICE_HOSTS` (fcm.googleapis.com,
  push.services.mozilla.com, push.apple.com, notify.windows.com; dot-boundary), `web-push` 3.6.7 sender
  (TTL 12h, 8 in flight, prune on 404/410 only), independent Expo/web fan-out. tRPC: `me.webPushConfig` →
  `{publicKey|null}`, `me.registerWebPush({endpoint, keys:{p256dh,auth}})` (PRECONDITION_FAILED
  `web_push_disabled` / BAD_REQUEST `invalid_push_subscription`), `me.unregisterWebPush({endpoint})`.
  Writer: api 458 passed/21 skipped, typecheck 0, lint 0, API docker build OK. Parent spot check: api
  458 passed. `test:pg` not run (only Postgres available is the owner's dev DB). Size ~1,300 lines, mostly
  tests + generated snapshot. `.env.example` VAPID lines pending — owner (agent-denied path).
- 2026-09-26: **W7 done.** `push.web.ts` real implementation behind a new seam `obtainPushAddress(client)`
  → `{id, register}` / `releasePushAddress(client, id)` (native keeps `registerPushToken`); runtime
  availability (`KNOWN_PUSH_AVAILABILITY` web = null to keep static HTML and first render identical);
  web never asks on launch, only from a tap (settings button, primer "yes"); distinct copy for iOS not
  installed / browser unsupported / server VAPID off (en + es); VAPID key rotation unsubscribes and
  unregisters the old endpoint; sw.js `push` always shows a notification, `notificationclick` focuses +
  postMessage or opens `/?notification=…`, routing stays in the app's `resolveNotificationTarget`.
  Writer: mobile typecheck 0, repo typecheck 0, lint 0, mobile 715/715, export has no `expo-notifications`,
  container 200 on `/`, `/sw.js`. Parent spot check: mobile 715/715. Real delivery to a device NOT verified.
- 2026-09-26: **W8 done.** `docs/coolify.md` new "Already running the API? Upgrade path" (8 steps: backup →
  VAPID keys → sibling domain → API env + redeploy (migration 0002) → web app resource → laptop check →
  iPhone Add to Home Screen + allow → Android unchanged), VAPID env/troubleshooting/service worker/§6 rows;
  `self-hosting.md`, `building-mobile.md`, `README.md` aligned; `docker-compose.prod.yml` passes the three
  VAPID vars as optional (`${…:-}`). Writer: `docker compose … config -q` 0 with dummy required vars,
  required set unchanged; lint 0; `web-push generate-vapid-keys` runs; every command/var/message checked
  against source.

- 2026-09-26: **Full repo checks green** (parent): `pnpm typecheck` 0, `pnpm lint` 0, `pnpm test` domain 314/314,
  api 458 passed/21 skipped, mobile 715/715. New files marked intent-to-add (`git add -N`, reversible) so
  native review STATUS could proceed; START returned consent/v3 (risk high, 68 files, 7,233 lines) —
  the consent prompt was interrupted and never answered, so no native review ran.
- 2026-09-26: owner asked to commit; committed on branch `feat/web-pwa-push` as three work units (API, web
  app, docs).

## Next step

Owner: merge the branch, add the VAPID + `WEB_APP_URL` lines to `.env.example`, deploy per
`docs/coolify.md` → "Already running the API? Upgrade path", and run the first real-device push test. Owner: add the VAPID + `WEB_APP_URL`
lines to `.env.example` (agent-denied path); first real-device push test.
