import { z } from 'zod';

const MIN_SECRET_LENGTH = 16;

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

const envSchema = z.object({
  DATABASE_URL: z.string().min(1),
  PUBLIC_URL: z.string().url().default('http://localhost:3000'),
  BETTER_AUTH_SECRET: z.string().min(MIN_SECRET_LENGTH),
  TRUSTED_ORIGINS: z.string().default(''),
  EXPO_ACCESS_TOKEN: z.string().min(1).optional(),
  PORT: z.coerce.number().int().min(1).max(65_535).default(3000),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
});

export interface Config {
  readonly databaseUrl: string;
  /** Origin the API is reachable at; QR sticker payloads are built from it. */
  readonly publicUrl: string;
  readonly authSecret: string;
  /** Origins better-auth and CORS accept, public url first. */
  readonly trustedOrigins: readonly string[];
  readonly expoAccessToken: string | null;
  readonly port: number;
  readonly nodeEnv: 'development' | 'test' | 'production';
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

  return {
    databaseUrl: values.DATABASE_URL,
    publicUrl,
    authSecret: values.BETTER_AUTH_SECRET,
    trustedOrigins: [publicUrl, ...extraOrigins],
    expoAccessToken: values.EXPO_ACCESS_TOKEN ?? null,
    port: values.PORT,
    nodeEnv: values.NODE_ENV,
  };
}
