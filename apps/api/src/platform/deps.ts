import type { ChoreRepository } from '../chores/application/ports.js';
import type { HouseholdRepository, MemberRepository } from '../households/application/ports.js';
import type { UserRepository } from '../me/application/ports.js';
import type { PointsRepository } from '../points/application/ports.js';
import type { TaskRepository } from '../schedule/application/ports.js';
import type { ChoreLogRepository } from '../tracking/application/ports.js';
import type { Clock } from './clock.js';
import { systemClock } from './clock.js';
import type { Database } from './db/types.js';
import type { EventPublisher } from './events.js';
import { noopEvents } from './events.js';
import type { IdGenerator } from './ids.js';
import { uuidV7Ids } from './ids.js';
import type { RateLimiter } from './rate-limit.js';
import { createRateLimiter } from './rate-limit.js';
import { createRepositories } from './repositories.js';
import type { TokenGenerator } from './tokens.js';
import { cryptoTokens } from './tokens.js';

/** Every port a use-case can reach. Bound to one connection or transaction. */
export interface Repositories {
  readonly households: HouseholdRepository;
  readonly members: MemberRepository;
  readonly users: UserRepository;
  readonly chores: ChoreRepository;
  readonly tasks: TaskRepository;
  readonly logs: ChoreLogRepository;
  readonly points: PointsRepository;
}

/**
 * The application's whole outside world. Use-cases take this object and nothing
 * else, so every one of them can run against fakes or against PGlite.
 */
export interface AppDeps {
  readonly repos: Repositories;
  /** Runs `body` inside one database transaction with transaction-bound repositories. */
  transaction<T>(body: (repos: Repositories) => Promise<T>): Promise<T>;
  readonly clock: Clock;
  readonly ids: IdGenerator;
  readonly tokens: TokenGenerator;
  /** Injected so invite-code generation is deterministic in tests. */
  readonly random: () => number;
  /** Where use-cases announce what happened, once it is durable. */
  readonly events: EventPublisher;
  readonly limits: {
    readonly join: RateLimiter;
  };
}

/** Joining is guessing an invite code; 10 tries per 10 minutes is generous. */
const JOIN_LIMIT = 10;
const JOIN_WINDOW_MS = 10 * 60 * 1000;

export interface CreateDepsOptions {
  readonly db: Database;
  readonly clock?: Clock;
  readonly ids?: IdGenerator;
  readonly tokens?: TokenGenerator;
  readonly random?: () => number;
  readonly events?: EventPublisher;
}

export function createDeps(options: CreateDepsOptions): AppDeps {
  const { db } = options;
  const clock = options.clock ?? systemClock;

  return {
    repos: createRepositories(db),
    transaction: (body) => db.transaction((tx) => body(createRepositories(tx))),
    clock,
    ids: options.ids ?? uuidV7Ids,
    tokens: options.tokens ?? cryptoTokens,
    random: options.random ?? Math.random,
    events: options.events ?? noopEvents,
    limits: {
      join: createRateLimiter({ limit: JOIN_LIMIT, windowMs: JOIN_WINDOW_MS, clock }),
    },
  };
}
