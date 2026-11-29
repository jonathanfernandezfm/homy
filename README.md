# Homy

![Web application](https://img.shields.io/badge/Web_application-1f6feb?style=flat-square)
![Mobile app](https://img.shields.io/badge/Mobile_app-bf3989?style=flat-square)
![2026](https://img.shields.io/badge/2026-6e7781?style=flat-square)

Homy is a self-hosted household-chore tracker for a family. Log a chore in one tap — from the home
screen, an Android widget, a launcher shortcut, or by scanning a QR sticker stuck to the cupboard.
Chores earn points, points feed a fairness view, and points can be spent to pass a chore to whoever
is next in the rotation.

It runs on your own machine. The only third-party account it needs is Expo's, and only if you want
notifications on the Android app; the web app's notifications use the browser's own push service
with keys you generate yourself.

- Email and password accounts; multiple households per person, joined by code.
- A starter catalog of chores, plus your own; recurring schedules (every N days, weekdays, day of
  month) and assignment that is fixed, open to anyone, or rotating.
- Per-chore QR stickers, a printable A4 sheet, and an in-app scanner.
- Points ledger, passes, activity feed with kudos, stats and streaks.
- Push notifications for activity, streaks, reminders, passes and kudos — each one toggleable.
- English and Spanish.
- A native Android build, and the same app in a browser — installable on an iPhone home screen,
  since there is no iOS build, with push through standard Web Push. The widget and the in-app
  camera scanner are Android-only;
  [`docs/coolify.md`](docs/coolify.md#6-what-does-not-work-in-a-browser) is the honest list.

## Quick start

You need Docker with the Compose plugin. That is all — Node and pnpm are only needed if you want to
work on the code.

```sh
git clone <this repository> homy
cd homy

printf 'POSTGRES_PASSWORD=%s\n' "$(openssl rand -hex 24)"     >> .env
printf 'BETTER_AUTH_SECRET=%s\n' "$(openssl rand -base64 32)" >> .env
printf 'PUBLIC_URL=http://localhost:3000\n'                   >> .env

docker compose -f docker-compose.prod.yml up --build -d
curl http://127.0.0.1:3000/health
```

Two containers start, the database migrates itself on first boot, and `/health` answers
`{"status":"ok","version":"0.1.0"}`. Compose refuses to start at all if any of the three variables
is missing.

`-hex` for the database password is not a style choice: it is pasted into `DATABASE_URL`, and a `/`
from base64 makes the API die on `TypeError: Invalid URL`. Set `PUBLIC_URL` to the address phones
actually use before printing any QR stickers — it is baked into every one of them.

Next: put a reverse proxy in front of it and build the app —
[`docs/self-hosting.md`](docs/self-hosting.md) and
[`docs/building-mobile.md`](docs/building-mobile.md).

## Working on the code

```sh
corepack enable
pnpm install
docker compose up -d db          # the development database, separate from the stack above

DATABASE_URL=postgres://homy:homy@localhost:54329/homy \
BETTER_AUTH_SECRET=<at least 32 characters> \
PUBLIC_URL=http://localhost:3000 \
TRUSTED_ORIGINS=http://localhost:8099 \
  pnpm dev:api

pnpm --filter @homy/mobile exec expo start --web --port 8099
```

`TRUSTED_ORIGINS=http://localhost:8099` is required for the browser preview's sign-in to pass CORS.
There is a component gallery at `/_design`.

### Demo data

`pnpm --filter @homy/api seed` fills a **development** database with "Casa Demo": three people,
weeks of history, tasks, passes and kudos. It refuses to run unless `NODE_ENV` is not `production`,
`PUBLIC_URL` is a loopback address, and the database holds no accounts it did not create
(`--allow-existing-users` to override that last one). There is no built-in password: set
`SEED_PASSWORD` (12 characters or more), or let it generate one and print it once.

It is kept out of the production image entirely, and the build fails if it ever reaches it.

The seed reads the same configuration the API does, so it needs the same variables in the shell:

```sh
DATABASE_URL=postgres://homy:homy@localhost:54329/homy \
BETTER_AUTH_SECRET=<at least 32 characters> \
PUBLIC_URL=http://localhost:3000 \
SEED_PASSWORD=<at least 12 characters> \
  pnpm --filter @homy/api seed --reset
```

Full details, including what each guard refuses and why, in
[`docs/self-hosting.md`](docs/self-hosting.md#the-demo-seed).

## Repository layout

```
apps/api/          Hono + tRPC + Drizzle over Postgres. Hexagonal: use-cases in
                   <feature>/application, adapters in <feature>/infra.
  drizzle/         Committed SQL migrations, applied on boot.
  Dockerfile       Multi-stage; build it from the repository root.
apps/mobile/       Expo (SDK 57) + expo-router. Screens are thin routes that render a
                   container from src/features/<feature>/; shared UI in src/ui.
  eas.json         development / preview / production build profiles.
  Dockerfile.web   The same app as static files behind nginx — the iPhone version.
                   Build it from the repository root; web-server/ holds its config.
packages/domain/   Pure TypeScript: recurrence, rotation, points, streaks, fairness,
                   QR payloads, schemas. No I/O, no framework.
docs/              Self-hosting, mobile builds, assets, roadmap, design spec.
odd/tasks/         The build ledger — what was done, decided and observed, task by task.
docker-compose.yml         Development database only.
docker-compose.prod.yml    The self-hosting stack: database + API.
```

## Scripts

| Script | Description |
|---|---|
| `pnpm typecheck` | Type-check every package (`tsc --noEmit`) |
| `pnpm lint` | Check formatting and lint rules with Biome |
| `pnpm format` | Apply Biome formatting and safe lint fixes |
| `pnpm test` | Run tests in every package (Vitest) |
| `pnpm dev:api` | Run the API server in watch mode |
| `pnpm dev:mobile` | Start the Expo dev server |
| `pnpm dev:web` | Run the mobile app in the browser (Expo web) |
| `pnpm --filter @homy/api seed` | Fill a development database with demo data |
| `pnpm --filter @homy/api test:pg` | Integration tests against a real Postgres |

## Documentation

- [Self-hosting](docs/self-hosting.md) — requirements, environment reference, reverse proxy and
  TLS, backups, upgrades, troubleshooting, security notes.
- [Deploying on Coolify](docs/coolify.md) — database, API and the **web app** as three Coolify
  resources: exact settings, the same-site domain rule, iPhone "Add to Home Screen" and
  notifications, what does not work in a browser, and the upgrade path for an API already running.
- [Building the app](docs/building-mobile.md) — EAS profiles, pointing the app at your server, push
  notifications, the widget, deep links, and the device checklist.
- [Artwork](docs/assets-needed.md) — what the painted set delivers, where it lives, and the few
  images still missing.
- [Roadmap](docs/roadmap.md) — what is out of scope, open decisions, and known defects.
- [Design spec](docs/superpowers/specs/2026-09-19-homy-mvp-design.md) — the whole thing, as
  designed.

## Status

MVP, built and verified on Windows with no Android SDK and no macOS. The API and the browser
preview are exercised end to end; the Android widget, launcher shortcuts, push delivery, camera
scanning and printing have never run on a device. Both documents above say exactly which.
