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
