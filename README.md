# Homy

Homy is a cozy, self-hostable household-chore tracker. Members of a household log chores in one
tap, earn points, and see fairness stats so chores even out over time.

## Prerequisites

- Node.js 22+
- pnpm 10 (`corepack enable` recommended)
- Docker (for the local Postgres database)

## Getting started

```sh
pnpm install
docker compose up db
pnpm dev:api
```

## Demo data

`pnpm --filter @homy/api seed` fills a local database with a household called
"Casa Demo": three people, eight weeks of chore history, tasks, passes and
kudos. Pass `--reset` to replace an existing demo.

The seed writes fake people into whatever database it is pointed at, so it
refuses to start unless all of the following hold:

- `NODE_ENV` is not `production`.
- `PUBLIC_URL` is a loopback address — `localhost`, `127.0.0.1` or `[::1]`.
  There is no override: a demo belongs on the machine you are sitting at.
- The database holds no accounts other than the demo's own three. Pass
  `--allow-existing-users` to seed one that does.

There is no built-in password. Set `SEED_PASSWORD` (12 characters or more) to
choose one, or leave it unset and the seed generates a random password for that
run and prints it once when it finishes — it is stored nowhere else.

```sh
SEED_PASSWORD=your-local-demo-password pnpm --filter @homy/api seed --reset
```

## Scripts

| Script | Description |
|--------|-------------|
| `pnpm typecheck` | Type-check every package (`tsc --noEmit`) |
| `pnpm lint` | Check formatting and lint rules with Biome |
| `pnpm format` | Apply Biome formatting and safe lint fixes |
| `pnpm test` | Run tests in every package (Vitest) |
| `pnpm dev:api` | Run the API server in watch mode |
| `pnpm dev:mobile` | Start the Expo dev server |
| `pnpm dev:web` | Run the mobile app in the browser (Expo web) |
