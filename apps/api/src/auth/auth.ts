import { expo } from '@better-auth/expo';
import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { CLIENT_IP_HEADER } from '../platform/client-ip.js';
import { account, session, user, verification } from '../platform/db/schema.js';
import type { Database } from '../platform/db/types.js';

/** Sign-in and sign-up are the only brute-forceable auth doors; keep them narrow. */
const AUTH_WINDOW_SECONDS = 60;
const AUTH_MAX_REQUESTS = 60;
const CREDENTIALS_WINDOW_SECONDS = 5 * 60;
const CREDENTIALS_MAX_REQUESTS = 10;
/**
 * Reading the session is not one of those doors: the caller's own signed cookie
 * is either valid or it is not, and there is nothing to enumerate by asking
 * again. Meanwhile every launch, every window focus, every `online` event and
 * every Retry asks — from every phone in the house, all of which share one
 * address behind Docker's bridge. The default sixty a minute is a limit a busy
 * household meets by being a household, so `/get-session` gets its own ceiling:
 * high enough that people never meet it, finite so a client stuck in a loop
 * still cannot spin the database.
 */
const SESSION_CHECK_WINDOW_SECONDS = 60;
export const SESSION_CHECK_MAX_REQUESTS = 600;
const MIN_PASSWORD_LENGTH = 8;

export interface AuthOptions {
  readonly db: Database;
  readonly secret: string;
  readonly baseURL: string;
  readonly trustedOrigins: readonly string[];
}

/**
 * better-auth owns the `user`, `session`, `account` and `verification` tables.
 * Hofy's own profile columns on `user` are deliberately *not* declared as
 * additional fields: they have database defaults and are edited through
 * `me.update`, so better-auth never needs to know about them.
 */
export function createAuth(options: AuthOptions) {
  return betterAuth({
    appName: 'Hofy',
    secret: options.secret,
    baseURL: options.baseURL,
    basePath: '/api/auth',
    trustedOrigins: [...options.trustedOrigins],
    database: drizzleAdapter(options.db, {
      provider: 'pg',
      schema: { user, session, account, verification },
    }),
    advanced: {
      // better-auth would otherwise read `X-Forwarded-For` itself, which any
      // client can write: a rotating value dodges the limits below, and a
      // multi-valued one resolves to no address at all and drops every caller
      // into one shared bucket. `createServer` resolves the address once — from
      // the socket, or from the proxy chain when `TRUST_PROXY` is on — and
      // hands it over on this header, which it strips from incoming requests.
      ipAddress: { ipAddressHeaders: [CLIENT_IP_HEADER] },
      // better-auth turns the origin check off by itself when `NODE_ENV` says
      // `test`. Pinning it keeps the CSRF rule identical everywhere, including
      // in the tests that prove a foreign origin is refused.
      disableOriginCheck: false,
    },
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
        // Keyed on the path, so widening this one widens nothing else.
        '/get-session': {
          window: SESSION_CHECK_WINDOW_SECONDS,
          max: SESSION_CHECK_MAX_REQUESTS,
        },
      },
    },
    plugins: [expo()],
  });
}

export type Auth = ReturnType<typeof createAuth>;
