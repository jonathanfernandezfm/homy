import Constants from 'expo-constants';

/**
 * Where the API lives. Everything else in `src/lib` builds its URLs from here,
 * so a self-hoster changes one variable (spec §7).
 *
 * `EXPO_PUBLIC_*` is inlined by Metro at build time — it is not read from the
 * environment at runtime — which is why the fallback lives in `app.config.ts`'s
 * `extra` rather than in a second `process.env` lookup.
 */

function trimTrailingSlashes(value: string): string {
  let end = value.length;
  while (end > 0 && value.charCodeAt(end - 1) === 47 /* '/' */) end -= 1;
  return value.slice(0, end);
}

function configuredFallback(): string {
  const extra = Constants.expoConfig?.extra;
  const candidate =
    extra !== undefined && extra !== null && typeof extra === 'object'
      ? (extra as Record<string, unknown>).defaultApiUrl
      : undefined;
  return typeof candidate === 'string' && candidate.length > 0
    ? candidate
    : 'http://localhost:3000';
}

const configured = process.env.EXPO_PUBLIC_API_URL;

/** Origin of the Hofy API, never with a trailing slash. */
export const API_URL = trimTrailingSlashes(
  configured !== undefined && configured.length > 0 ? configured : configuredFallback(),
);

/** better-auth is mounted at `/api/auth` (spec §4). */
export const AUTH_BASE_URL = `${API_URL}/api/auth`;

/** tRPC is mounted at `/trpc`. */
export const TRPC_URL = `${API_URL}/trpc`;
