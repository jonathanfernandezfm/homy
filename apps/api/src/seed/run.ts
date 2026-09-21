import type { FakeClock } from '../platform/clock.js';
import { type Config, loadConfig } from '../platform/config.js';
import type { Database } from '../platform/db/types.js';
import type { AppDeps } from '../platform/deps.js';
import type { SeedUsers } from './auth-users.js';
import {
  assertLoopbackPublicUrl,
  assertNotProduction,
  assertOnlyDemoUsers,
  resolveSeedPassword,
  SeedRefusal,
} from './guards.js';
import { type SeedReport, seedDemoHousehold } from './seed-demo.js';

export const SEED_USAGE = 'Usage: pnpm --filter @hofy/api seed [--reset] [--allow-existing-users]';

export interface SeedArgs {
  /** Deletes an existing demo first; without it an existing one is refused. */
  readonly reset: boolean;
  /** Seeds a database that already holds accounts the demo did not create. */
  readonly allowExistingUsers: boolean;
}

const KNOWN_FLAGS = new Set(['--reset', '--allow-existing-users']);

export function parseSeedArgs(argv: readonly string[]): SeedArgs {
  const unknown = argv.filter((arg) => !KNOWN_FLAGS.has(arg));
  if (unknown.length > 0) {
    throw new SeedRefusal(`Unknown argument ${JSON.stringify(unknown[0])}. ${SEED_USAGE}`);
  }
  return {
    reset: argv.includes('--reset'),
    allowExistingUsers: argv.includes('--allow-existing-users'),
  };
}

/** An open database and everything the seed drives the API with. */
export interface SeedSession {
  readonly db: Database;
  readonly deps: AppDeps;
  /** The very clock `deps.clock` reads: the script travels through time on it. */
  readonly clock: FakeClock;
  readonly users: SeedUsers;
  close(): Promise<void>;
}

export interface SeedRuntime {
  readonly env: Record<string, string | undefined>;
  readonly argv: readonly string[];
  /** The instant the generated history ends on. */
  readonly now: Date;
  /** Opens the database. Not called until every environment guard has passed. */
  open(config: Config): Promise<SeedSession>;
}

export interface SeedOutcome {
  readonly report: SeedReport;
  readonly password: string;
  /** True when no `SEED_PASSWORD` was given and one was made for this run. */
  readonly generatedPassword: boolean;
}

/**
 * The seed, guards first.
 *
 * Every refusal that can be decided from the environment is decided before the
 * database is so much as opened, and the one that cannot — whose accounts are
 * already in there — is decided before the first row is written. This script
 * writes fake people into whatever it is pointed at and deletes them again, so
 * "which database is this" is the only question that matters.
 */
export async function runDemoSeed(runtime: SeedRuntime): Promise<SeedOutcome> {
  const args = parseSeedArgs(runtime.argv);
  assertNotProduction(runtime.env);
  const config = loadConfig(runtime.env);
  assertLoopbackPublicUrl(config.publicUrl);
  const password = resolveSeedPassword(runtime.env);

  const session = await runtime.open(config);
  try {
    await assertOnlyDemoUsers(session.db, args.allowExistingUsers);
    const report = await seedDemoHousehold({
      db: session.db,
      deps: session.deps,
      clock: session.clock,
      users: session.users,
      password: password.value,
      now: runtime.now,
      reset: args.reset,
    });
    return { report, password: password.value, generatedPassword: password.generated };
  } finally {
    await session.close();
  }
}
