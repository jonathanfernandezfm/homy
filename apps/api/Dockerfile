# syntax=docker/dockerfile:1

# Hofy API image.
#
# Build it from the REPOSITORY ROOT, not from this directory — the API depends
# on the `packages/domain` workspace package and on the root `pnpm-lock.yaml`:
#
#   docker build -f apps/api/Dockerfile -t hofy-api .
#
# The API runs its TypeScript through the `tsx` loader rather than a compiled
# bundle. That is deliberate: `packages/domain` publishes `./src/index.ts` as
# its only entry point, and the mobile app resolves that same entry through
# Metro — so compiling the API would mean compiling the domain package, giving
# it a second set of exports, and teaching Metro about them. One loader in one
# image is a far smaller change than a second build graph every other package
# has to agree with, and it runs exactly the code the test suite runs. `tsx` is
# therefore a runtime dependency of `@hofy/api`, not a dev one.

FROM node:22-alpine AS base
ENV PNPM_HOME=/pnpm
ENV PATH=$PNPM_HOME:$PATH
RUN corepack enable
WORKDIR /app


# --- dependencies -----------------------------------------------------------
# Manifests only, so editing a source file does not re-run the install.
FROM base AS deps

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY packages/domain/package.json packages/domain/
COPY apps/api/package.json apps/api/

# Kept under a second name so the derived lockfile can be checked against it
# after the pruning pass below.
COPY pnpm-lock.yaml /committed-pnpm-lock.yaml

# `apps/mobile` is absent from this stage on purpose, so the `apps/*` glob in
# `pnpm-workspace.yaml` resolves to the API alone.
#
# Two settings, both scoped to this image and neither written back to the repo:
#
# * `auto-install-peers=false`. The API depends on `@better-auth/expo` for its
#   server half — the plugin that promotes the app's `expo-origin` header
#   before better-auth's CSRF check (`src/auth/auth.ts`). Its *optional* peers
#   are `expo`, `react-native`, `expo-constants`, `expo-linking` and
#   `expo-secure-store`, and pnpm installs optional peers by default: measured,
#   that is 55 packages against 696, and 65 MB of `node_modules` against 600 MB
#   of React Native and Hermes that this image never loads.
# * `side-effects-cache=false` keeps the install from depending on a cache this
#   stage does not carry between builds.
RUN printf '\nauto-install-peers=false\nside-effects-cache=false\n' >> .npmrc

# Pruning pass. `--lockfile-only` writes a lockfile for THIS workspace — no
# mobile importer, no auto-installed peers — and downloads no package. Every
# specifier is unchanged and already recorded, so pnpm reuses the committed
# resolutions rather than picking new ones: run against an unmodified
# repository the pruned lockfile pins exactly the versions `pnpm-lock.yaml`
# pins. (`--offline` would state that as a hard guarantee, but pnpm still wants
# registry metadata for packages it is about to drop, so it cannot be used.)
RUN pnpm install --lockfile-only --prefer-offline

# …and the check that says so, rather than trusting it. `--prefer-offline` is a
# preference, not a promise: the pass does reach the registry, so nothing in
# pnpm stops it from resolving something the committed lockfile never pinned.
#
# Every package in a pnpm lockfile carries a `resolution: {integrity: sha512-…}`
# — a hash of the tarball, so a different version or a republished tarball is a
# different string. The derived lockfile's set must therefore be a SUBSET of the
# committed one. (A subset, not equality: pruning the mobile importer is exactly
# what this stage is for, so the committed lockfile legitimately has more.)
RUN set -eu; \
    grep -oE 'sha512-[A-Za-z0-9+/=]+' pnpm-lock.yaml | sort -u > /tmp/derived-integrities; \
    grep -oE 'sha512-[A-Za-z0-9+/=]+' /committed-pnpm-lock.yaml | sort -u > /tmp/committed-integrities; \
    extra="$(comm -23 /tmp/derived-integrities /tmp/committed-integrities)"; \
    if [ -n "$extra" ]; then \
      echo 'ERROR: the in-build lockfile pass resolved packages the committed pnpm-lock.yaml does not pin.'; \
      echo 'Run `pnpm install` on the host and commit pnpm-lock.yaml. Unpinned integrities:'; \
      echo "$extra"; \
      exit 1; \
    fi; \
    echo "lockfile guard: $(wc -l < /tmp/derived-integrities) integrities, every one pinned by the committed lockfile"

# The install proper, from that lockfile: frozen, and production-only, so
# vitest, PGlite, drizzle-kit and TypeScript stay out of the image.
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
    pnpm install --frozen-lockfile --prod


# --- runtime ----------------------------------------------------------------
FROM base AS runtime

ENV NODE_ENV=production
# The API reads PORT; 3000 is also what `PUBLIC_URL` defaults to.
ENV PORT=3000

# Manifests, the pnpm workspace links and the production `node_modules` trees.
COPY --from=deps /app ./

# Source. `packages/domain/src` and `apps/api/src` are what `tsx` loads;
# `apps/api/drizzle` holds the SQL the server applies on boot
# (`src/platform/db/migrate.ts` resolves it relative to its own module URL).
COPY packages/domain/src packages/domain/src
COPY apps/api/drizzle apps/api/drizzle
COPY apps/api/src apps/api/src

# The demo seed and the mobile app never enter the build context at all —
# `.dockerignore` drops them — so they are absent from every layer, not merely
# from the final filesystem. Deleting them with `RUN rm -rf` here would leave
# them readable in the layer underneath, which `docker save` will happily show
# you. This is the assertion that the exclusion is still in place: if somebody
# drops either line from `.dockerignore`, the build fails here rather than
# shipping a seed that would inherit the production `DATABASE_URL`.
RUN test ! -e apps/api/src/seed \
    && test ! -e apps/mobile \
    && echo 'seed and mobile confirmed absent from the build context'

# `node` (uid 1000) ships with the base image. Everything above is root-owned
# and world-readable, which is what a process that only ever reads them wants.
USER node

EXPOSE 3000

# Node's own fetch, so the image needs neither curl nor wget. A `--spider`
# style probe would also pass on a 500; this one checks the status.
HEALTHCHECK --interval=15s --timeout=5s --start-period=30s --retries=5 \
    CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

WORKDIR /app/apps/api

# Exec form, so `node` is PID 1 and Docker's SIGTERM reaches the process that
# installed the handler. `node --import tsx` registers the loader in THIS
# process; the `tsx` CLI would fork a child and a signal delivered to the
# parent would then have to be relayed.
CMD ["node", "--import", "tsx", "src/index.ts"]
