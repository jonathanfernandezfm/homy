import { expo } from '@better-auth/expo';
import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { account, session, user, verification } from '../platform/db/schema.js';
import type { Database } from '../platform/db/types.js';

/** Sign-in and sign-up are the only brute-forceable auth doors; keep them narrow. */
const AUTH_WINDOW_SECONDS = 60;
const AUTH_MAX_REQUESTS = 60;
const CREDENTIALS_WINDOW_SECONDS = 5 * 60;
const CREDENTIALS_MAX_REQUESTS = 10;
const MIN_PASSWORD_LENGTH = 8;

export interface AuthOptions {
  readonly db: Database;
  readonly secret: string;
  readonly baseURL: string;
  readonly trustedOrigins: readonly string[];
}

/**
 * better-auth owns the `user`, `session`, `account` and `verification` tables.
 * Homy's own profile columns on `user` are deliberately *not* declared as
 * additional fields: they have database defaults and are edited through
 * `me.update`, so better-auth never needs to know about them.
 */
export function createAuth(options: AuthOptions) {
  return betterAuth({
    appName: 'Homy',
    secret: options.secret,
    baseURL: options.baseURL,
    basePath: '/api/auth',
    trustedOrigins: [...options.trustedOrigins],
    database: drizzleAdapter(options.db, {
      provider: 'pg',
      schema: { user, session, account, verification },
    }),
    emailAndPassword: {
      enabled: true,
      minPasswordLength: MIN_PASSWORD_LENGTH,
      // No transactional mail in the MVP, so verification would lock people out.
      requireEmailVerification: false,
    },
    rateLimit: {
      enabled: true,
      storage: 'memory',
      window: AUTH_WINDOW_SECONDS,
      max: AUTH_MAX_REQUESTS,
      customRules: {
        '/sign-in/email': {
          window: CREDENTIALS_WINDOW_SECONDS,
          max: CREDENTIALS_MAX_REQUESTS,
        },
        '/sign-up/email': {
          window: CREDENTIALS_WINDOW_SECONDS,
          max: CREDENTIALS_MAX_REQUESTS,
        },
      },
    },
    plugins: [expo()],
  });
}

export type Auth = ReturnType<typeof createAuth>;
