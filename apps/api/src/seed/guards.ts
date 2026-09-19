import { randomBytes } from 'node:crypto';
import { notInArray } from 'drizzle-orm';
import { user } from '../platform/db/schema.js';
import type { Database } from '../platform/db/types.js';
import { DEMO_EMAILS } from './demo-store.js';

/**
 * A reason the seed will not start, as opposed to a failure while it runs. The
 * CLI prints one of these as a single line and exits non-zero; anything else
 * keeps its stack trace, because anything else is a bug.
 */
export class SeedRefusal extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SeedRefusal';
  }
}

/**
 * The only hosts a demo database is allowed to be reachable at. `NODE_ENV` is
 * no guard at all — nothing in this repository sets it, so an unset one reads
 * as "development" and a staging box would seed itself with three fake people
 * and a known password. Where the API actually answers is the honest signal.
 */
const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

/** Shortest `SEED_PASSWORD` worth accepting from whoever runs the seed. */
export const MIN_SEED_PASSWORD_LENGTH = 12;
/** Bytes behind a generated password; base64url turns 18 of them into 24 characters. */
const GENERATED_PASSWORD_BYTES = 18;

export function assertNotProduction(env: Record<string, string | undefined>): void {
  if (env.NODE_ENV === 'production') {
    throw new SeedRefusal('The demo seed refuses to run with NODE_ENV=production.');
  }
}

export function assertLoopbackPublicUrl(publicUrl: string): void {
  const host = hostOf(publicUrl);
  if (host === null || !LOOPBACK_HOSTS.has(host)) {
    throw new SeedRefusal(
      `The demo seed refuses to run against PUBLIC_URL=${publicUrl}: it must be a loopback address (localhost, 127.0.0.1 or [::1]).`,
    );
  }
}

function hostOf(value: string): string | null {
  try {
    return new URL(value).hostname;
  } catch {
    return null;
  }
}

export interface SeedPassword {
  readonly value: string;
  /** True when no `SEED_PASSWORD` was given and one was made for this run. */
  readonly generated: boolean;
}

/**
 * The seed has no password of its own. A built-in one is a credential that
 * ships in the repository, works on every machine the seed has ever touched and
 * outlives the demo it was made for; one that is generated per run and printed
 * once cannot be typed into anything by accident.
 */
export function resolveSeedPassword(env: Record<string, string | undefined>): SeedPassword {
  const given = env.SEED_PASSWORD;
  if (given === undefined || given === '') {
    return { value: randomBytes(GENERATED_PASSWORD_BYTES).toString('base64url'), generated: true };
  }
  if (given.length < MIN_SEED_PASSWORD_LENGTH) {
    throw new SeedRefusal(
      `SEED_PASSWORD is ${given.length} characters; the demo seed needs at least ${MIN_SEED_PASSWORD_LENGTH}.`,
    );
  }
  return { value: given, generated: false };
}

/**
 * A database with accounts in it that are not the demo's is somebody's real
 * data until they say otherwise: the seed would sign three more people up in it
 * and `--reset` would later go looking for things to delete there.
 */
export async function assertOnlyDemoUsers(
  db: Database,
  allowExistingUsers: boolean,
): Promise<void> {
  if (allowExistingUsers) return;
  const outsiders = await db
    .select({ email: user.email })
    .from(user)
    .where(notInArray(user.email, [...DEMO_EMAILS]))
    .limit(1);
  const first = outsiders[0];
  if (first !== undefined) {
    throw new SeedRefusal(
      `This database already holds accounts the demo did not create (${first.email}); pass --allow-existing-users to seed it anyway.`,
    );
  }
}
