import { QR_DEEP_LINK_SCHEME } from '@homy/domain';
import { z } from 'zod';
import { decodeBase64Url, isP256PublicKey } from './base64url.js';

/** 32 characters is the shortest secret worth calling one for HMAC signing. */
const MIN_SECRET_LENGTH = 32;

/**
 * The mobile app's own origin. `@better-auth/expo` sends it as `expo-origin`
 * on every native request, and the plugin's server half promotes that header
 * to `Origin` before better-auth's CSRF check runs — so an install that never
 * wrote a `TRUSTED_ORIGINS` line would answer the app's first sign-up with
 * `403 INVALID_ORIGIN`.
 *
 * It is not an operator choice, which is why it is a constant rather than a
 * variable: it is this app's URL scheme, compiled into the binary and shared
 * with the QR deep link.
 */
export const APP_SCHEME_ORIGIN = `${QR_DEEP_LINK_SCHEME}://`;

/**
 * The values `.env.example` and copy-paste tutorials ship with. Long enough to
 * pass the length check and public enough to forge every session in the world,
 * so production refuses them outright.
 */
const PLACEHOLDER_SECRETS = [/change[-_ ]?me/i, /^your[-_ ]?secret/i, /^(?:secret|changeit)$/i];

function isPlaceholderSecret(secret: string): boolean {
  return PLACEHOLDER_SECRETS.some((pattern) => pattern.test(secret));
}

/** `a, b ,,c` → `['a', 'b', 'c']`. */
function splitList(value: string): string[] {
  return value
    .split(',')
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0);
}

function stripTrailingSlash(value: string): string {
  return value.replace(/\/+$/, '');
}

/**
 * Origins compare case-insensitively: `new URL().origin` lower-cases the scheme
 * and the host, and an operator writing the same origin by hand may not.
 */
function includesOrigin(origins: readonly string[], origin: string): boolean {
  return origins.some((entry) => entry.toLowerCase() === origin.toLowerCase());
}

/** A P-256 private scalar. */
const VAPID_PRIVATE_KEY_BYTES = 32;

const vapidPublicKey = z.string().refine(isP256PublicKey, {
  message: 'must be the base64url public key `npx web-push generate-vapid-keys` prints',
});

// The message never echoes the value: a boot error is the first thing pasted
// into an issue report, and this one is a signing key.
const vapidPrivateKey = z
  .string()
  .refine((value) => decodeBase64Url(value)?.length === VAPID_PRIVATE_KEY_BYTES, {
    message: 'must be the base64url private key `npx web-push generate-vapid-keys` prints',
  });

/**
 * Who push services contact about this sender. Apple's service rejects the
 * token (`BadJwtToken`) for anything but a `mailto:` address or a public
 * `https:` url — `localhost` included — and that failure is invisible from here:
 * every iPhone would simply never ring. So it is refused at boot instead.
 */
function isVapidSubject(value: string): boolean {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  if (url.protocol === 'mailto:') return /^[^@\s]+@[^@\s]+$/.test(url.pathname);
  return url.protocol === 'https:' && url.hostname !== 'localhost';
}

const vapidSubject = z.string().refine(isVapidSubject, {
  message: 'must be a mailto: address or a public https:// url (Apple refuses anything else)',
});

const VAPID_KEYS = ['VAPID_PUBLIC_KEY', 'VAPID_PRIVATE_KEY', 'VAPID_SUBJECT'] as const;

/** `.env` spells booleans as words; anything else is a typo worth failing on. */
const booleanFlag = z
  .string()
  .default('false')
  .transform((value) => value.trim().toLowerCase())
  .refine((value) => value === 'true' || value === 'false', {
    message: 'must be either "true" or "false"',
  })
  .transform((value) => value === 'true');

const envSchema = z
  .object({
    DATABASE_URL: z.string().min(1),
    PUBLIC_URL: z.string().url().default('http://localhost:3000'),
    BETTER_AUTH_SECRET: z.string().min(MIN_SECRET_LENGTH),
    /**
     * Where the web build of the app is hosted, when it is hosted at all. A
     * browser address, so only http(s): the QR landing page sends phones there
     * and its origin is trusted for CORS and for auth.
     */
    WEB_APP_URL: z
      .string()
      .url()
      .refine((value) => /^https?:\/\//i.test(value), {
        message: 'must be an http:// or https:// url, the address a browser opens',
      })
      // Its origin is handed to better-auth, which reads trusted origins as
      // patterns: `https://*.example.com` there would trust every subdomain to
      // drive sign-up, exactly what `TRUSTED_ORIGINS` is checked for below.
      .refine((value) => !value.includes('*'), {
        message: 'must name one exact host; a wildcard would be trusted as an origin',
      })
      .optional(),
    TRUSTED_ORIGINS: z.string().default(''),
    EXPO_ACCESS_TOKEN: z.string().min(1).optional(),
    PORT: z.coerce.number().int().min(1).max(65_535).default(3000),
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    /**
     * Whether exactly one reverse proxy in front of this API may be believed
     * about the client address. Off by default: forwarding headers are written
     * by whoever connects, and every rate limit is keyed on that address.
     */
    TRUST_PROXY: booleanFlag,
    /**
     * Standard Web Push for the web build (VAPID, RFC 8292). Optional, and all
     * three or none: a partial set is a typo, not a choice.
     */
    VAPID_PUBLIC_KEY: vapidPublicKey.optional(),
    VAPID_PRIVATE_KEY: vapidPrivateKey.optional(),
    VAPID_SUBJECT: vapidSubject.optional(),
  })
  .superRefine((values, ctx) => {
    const setKeys = VAPID_KEYS.filter((key) => values[key] !== undefined);
    if (setKeys.length > 0 && setKeys.length < VAPID_KEYS.length) {
      for (const key of VAPID_KEYS.filter((candidate) => values[candidate] === undefined)) {
        ctx.addIssue({
          code: 'custom',
          path: [key],
          message: `is missing; Web Push needs ${VAPID_KEYS.join(', ')} together, or none of them`,
        });
      }
    }

    if (values.NODE_ENV === 'production' && isPlaceholderSecret(values.BETTER_AUTH_SECRET)) {
      ctx.addIssue({
        code: 'custom',
        path: ['BETTER_AUTH_SECRET'],
        message: 'is a placeholder; generate one with `openssl rand -base64 32`',
      });
    }

    // better-auth accepts `*` as "any origin", which would let any page on the
    // internet drive sign-up and sign-in against this deployment.
    const wildcard = splitList(values.TRUSTED_ORIGINS).find((origin) => origin.includes('*'));
    if (wildcard !== undefined) {
      ctx.addIssue({
        code: 'custom',
        path: ['TRUSTED_ORIGINS'],
        message: `must list exact origins; ${JSON.stringify(wildcard)} is a wildcard`,
      });
    }
  });

export interface Config {
  readonly databaseUrl: string;
  /** Origin the API is reachable at; QR sticker payloads are built from it. */
  readonly publicUrl: string;
  readonly authSecret: string;
  /**
   * Where the web build is hosted, or `null` when the native app is the only
   * client. The QR landing page links `${webAppUrl}/q/{token}`.
   */
  readonly webAppUrl: string | null;
  /** Browser origins CORS answers for, public url first. */
  readonly trustedOrigins: readonly string[];
  /** What better-auth trusts: those origins plus the app's own scheme (§7). */
  readonly authTrustedOrigins: readonly string[];
  readonly expoAccessToken: string | null;
  readonly port: number;
  readonly nodeEnv: 'development' | 'test' | 'production';
  /** Whether the client address may be read from the forwarded chain (§7). */
  readonly trustProxy: boolean;
  /** The VAPID identity Web Push is signed with, or `null` when the web build gets none. */
  readonly webPush: WebPushConfig | null;
}

export interface WebPushConfig {
  /** Handed to browsers as `applicationServerKey`; public by design. */
  readonly publicKey: string;
  readonly privateKey: string;
  readonly subject: string;
}

/**
 * Reads the process environment once at boot. Throws with the offending
 * variable names so a misconfigured container fails loudly instead of at the
 * first request.
 */
export function loadConfig(env: NodeJS.ProcessEnv | Record<string, string | undefined>): Config {
  // `.env` files spell "unset" as `KEY=`; an empty string is not a value.
  const present = Object.fromEntries(
    Object.entries(env).filter(([, value]) => value !== undefined && value !== ''),
  );
  const parsed = envSchema.safeParse(present);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment: ${details}`);
  }

  const values = parsed.data;
  const publicUrl = stripTrailingSlash(values.PUBLIC_URL);
  const webAppUrl =
    values.WEB_APP_URL === undefined ? null : stripTrailingSlash(values.WEB_APP_URL);
  const extraOrigins = splitList(values.TRUSTED_ORIGINS).filter((origin) => origin !== publicUrl);
  const listedOrigins = [publicUrl, ...extraOrigins];
  // The web build is a browser client of this API, so its origin has to pass
  // CORS and better-auth's CSRF check. Its *origin*, not the url: it may be
  // served under a path, and an origin is all either guard compares. Derived
  // rather than asked for, so hosting the web app is one variable, not two.
  const webAppOrigin = webAppUrl === null ? null : new URL(webAppUrl).origin;
  const trustedOrigins =
    webAppOrigin === null || includesOrigin(listedOrigins, webAppOrigin)
      ? listedOrigins
      : [...listedOrigins, webAppOrigin];
  // The app scheme is never added to the CORS list: a native client sends no
  // `Origin` of its own, so allowing `homy://` there would answer a preflight
  // nobody makes and loosen a guard that only browsers are subject to.
  const alreadyListed = includesOrigin(trustedOrigins, APP_SCHEME_ORIGIN);

  return {
    databaseUrl: values.DATABASE_URL,
    publicUrl,
    authSecret: values.BETTER_AUTH_SECRET,
    webAppUrl,
    trustedOrigins,
    authTrustedOrigins: alreadyListed ? trustedOrigins : [...trustedOrigins, APP_SCHEME_ORIGIN],
    expoAccessToken: values.EXPO_ACCESS_TOKEN ?? null,
    port: values.PORT,
    nodeEnv: values.NODE_ENV,
    trustProxy: values.TRUST_PROXY,
    webPush:
      values.VAPID_PUBLIC_KEY === undefined ||
      values.VAPID_PRIVATE_KEY === undefined ||
      values.VAPID_SUBJECT === undefined
        ? null
        : {
            publicKey: values.VAPID_PUBLIC_KEY,
            privateKey: values.VAPID_PRIVATE_KEY,
            subject: values.VAPID_SUBJECT,
          },
  };
}
