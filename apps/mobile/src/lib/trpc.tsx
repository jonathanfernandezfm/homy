import type { AppRouter } from '@homy/api/router';
import { QueryClient } from '@tanstack/react-query';
import { createTRPCClient, httpBatchLink, type TRPCClientErrorLike } from '@trpc/client';
import { createTRPCContext } from '@trpc/tanstack-react-query';
import { Platform } from 'react-native';
import superjson from 'superjson';
import { sessionCookieHeader } from './auth-client';
import { TRPC_URL } from './env';

/**
 * The typed door to the API. Only the *type* of the router crosses the app
 * boundary (spec §2): `AppRouter` is imported with `import type`, so nothing
 * from `apps/api` is ever bundled into the app.
 */

/** Matches `auth-client.ts`: the web build is the only one with a cookie jar. */
const IS_WEB = Platform.OS === 'web';

export const { TRPCProvider, useTRPC, useTRPCClient } = createTRPCContext<AppRouter>();

/** Shape of an error thrown by any procedure, including its `reason` (spec §4). */
export type ApiError = TRPCClientErrorLike<AppRouter>;

/**
 * The stable machine-readable reason behind a failure, or `null` when the
 * server did not author one (a crash, a network failure). Screens translate it
 * with `t('error.<reason>')`; `null` falls back to `t('error.generic')`.
 */
export function reasonOf(error: unknown): string | null {
  if (error === null || typeof error !== 'object') return null;
  const data = (error as { data?: unknown }).data;
  if (data === null || typeof data !== 'object') return null;
  const reason = (data as { reason?: unknown }).reason;
  return typeof reason === 'string' ? reason : null;
}

/**
 * An unauthenticated answer. Used here to stop React Query retrying a call
 * that will keep failing; sending the person back to sign-in on one of these
 * is T8's job, once a screen actually fetches something — `SessionGate`
 * currently redirects on the *session*, not on a failed procedure.
 */
export function isUnauthenticated(error: unknown): boolean {
  if (error === null || typeof error !== 'object') return false;
  const data = (error as { data?: { code?: unknown } }).data;
  return data?.code === 'UNAUTHORIZED';
}

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        // Chores and balances change when somebody else in the house taps a
        // tile, so nothing is cached for long — but a screen that remounts
        // during a navigation should not flash a spinner either.
        staleTime: 30_000,
        retry: (failureCount, error) => !isUnauthenticated(error) && failureCount < 2,
        refetchOnWindowFocus: true,
      },
      mutations: {
        // Logging is optimistic (spec §6); a retry would double-log. The
        // API's duplicate guard makes that harmless, but a silent retry also
        // hides a real failure from the person who just tapped.
        retry: false,
      },
    },
  });
}

export function createApiClient() {
  return createTRPCClient<AppRouter>({
    links: [
      httpBatchLink({
        url: TRPC_URL,
        transformer: superjson,
        /**
         * On a device there is no cookie jar, so the session travels as an
         * explicit header read fresh from the keychain on every request
         * (`auth-client.ts`). On web this is `null` and the browser attaches
         * the cookie itself.
         */
        async headers() {
          const cookie = await sessionCookieHeader();
          return cookie === null ? {} : { cookie };
        },
        fetch(url, options) {
          // On web the browser owns the cookie and has to be told to send it
          // to another origin. On a device there is no cookie jar at all — the
          // session is the header above — and `include` would only ask React
          // Native's fetch to manage a store the app never writes to.
          return fetch(url, { ...options, credentials: IS_WEB ? 'include' : 'omit' });
        },
      }),
    ],
  });
}

export type ApiClient = ReturnType<typeof createApiClient>;
