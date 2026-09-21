import { QR_DEEP_LINK_SCHEME } from '@homy/domain';
import { z } from 'zod';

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
  })
  .superRefine((values, ctx) => {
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
  /** Browser origins CORS answers for, public url first. */
  readonly trustedOrigins: readonly string[];
  /** What better-auth trusts: those origins plus the app's own scheme (§7). */
  readonly authTrustedOrigins: readonly string[];
  readonly expoAccessToken: string | null;
  readonly port: number;
  readonly nodeEnv: 'development' | 'test' | 'production';
  /** Whether the client address may be read from the forwarded chain (§7). */
  readonly trustProxy: boolean;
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
  const extraOrigins = splitList(values.TRUSTED_ORIGINS).filter((origin) => origin !== publicUrl);
  const trustedOrigins = [publicUrl, ...extraOrigins];
  // The app scheme is never added to the CORS list: a native client sends no
  // `Origin` of its own, so allowing `homy://` there would answer a preflight
  // nobody makes and loosen a guard that only browsers are subject to.
  const alreadyListed = trustedOrigins.some((origin) => origin.toLowerCase() === APP_SCHEME_ORIGIN);

  return {
    databaseUrl: values.DATABASE_URL,
    publicUrl,
    authSecret: values.BETTER_AUTH_SECRET,
    trustedOrigins,
    authTrustedOrigins: alreadyListed ? trustedOrigins : [...trustedOrigins, APP_SCHEME_ORIGIN],
    expoAccessToken: values.EXPO_ACCESS_TOKEN ?? null,
    port: values.PORT,
    nodeEnv: values.NODE_ENV,
    trustProxy: values.TRUST_PROXY,
  };
}
