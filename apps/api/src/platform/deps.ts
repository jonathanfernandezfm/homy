import { randomInt } from 'node:crypto';
import type { RandomIndex } from '@homy/domain';
import type { FeedRepository, ReactionRepository } from '../activity/application/ports.js';
import type { ChoreRepository } from '../chores/application/ports.js';
import type { HouseholdRepository, MemberRepository } from '../households/application/ports.js';
import type { UserRepository } from '../me/application/ports.js';
import type {
  PushSender,
  PushTokenRepository,
  RecipientRepository,
  WebPushSender,
  WebPushSubscriptionRepository,
} from '../notifications/application/ports.js';
import { createConsolePushSender } from '../notifications/infra/console-push-sender.js';
import type { PointsRepository } from '../points/application/ports.js';
import { createRealtimeHub, type RealtimeHub } from '../realtime/application/hub.js';
import type { TaskRepository } from '../schedule/application/ports.js';
import type { StatsRepository } from '../stats/application/ports.js';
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
  readonly reactions: ReactionRepository;
  readonly feed: FeedRepository;
  readonly pushTokens: PushTokenRepository;
  readonly webPushSubscriptions: WebPushSubscriptionRepository;
  readonly recipients: RecipientRepository;
  readonly stats: StatsRepository;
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
  /**
   * Unbiased random indexes for invite codes. `crypto.randomInt` in production;
   * injected so tests can script the codes a household is given.
   */
  readonly random: RandomIndex;
  /** Where use-cases announce what happened, once it is durable. */
  readonly events: EventPublisher;
  /**
   * Where open realtime streams wait for their household to change. Only as
   * lively as the bus feeding it: `src/index.ts` subscribes it to `events`.
   */
  readonly realtime: RealtimeHub;
  /** How a notification reaches a phone; never allowed to fail a use-case. */
  readonly push: PushSender;
  /**
   * How a notification reaches a browser, or `null` when the deployment has no
   * VAPID keys: then the web app is told there is nothing to subscribe to, and
   * delivery never looks at browsers at all.
   */
  readonly webPush: WebPushSender | null;
  readonly limits: JoinLimits;
}

/**
 * Joining is guessing an invite code, the one brute-forceable door behind a
 * session. Only *failed* guesses are counted, on three keys at once: the caller
 * (accounts are free, so this alone is not enough), the client IP, and one
 * global budget that caps a distributed sweep.
 *
 * All three are in-memory and reset when the process restarts, which is enough
 * for a single-node MVP; a shared store is the roadmap item that makes them
 * hold across replicas and restarts (spec §9).
 */
export interface JoinLimits {
  readonly byUser: RateLimiter;
  readonly byIp: RateLimiter;
  readonly global: RateLimiter;
}

/** How many failed guesses each key tolerates inside one window. */
export interface JoinLimitBudgets {
  /** A person who mistypes a code from a group chat is still fine. */
  readonly user: number;
  /** A household onboarding several people from one Wi-Fi is still fine. */
  readonly ip: number;
  /**
   * The whole deployment's failure budget. Far above real usage and far below
   * what an 8-character code needs: 300 wrong guesses per 10 minutes is ~43k a
   * day against ~8.5e11 codes. It is also the one limiter a determined
   * attacker can use to slow everyone else down, which is the price of having
   * a ceiling at all.
   */
  readonly global: number;
  readonly windowMs: number;
}

export const DEFAULT_JOIN_LIMITS: JoinLimitBudgets = {
  user: 10,
  ip: 30,
  global: 300,
  windowMs: 10 * 60 * 1000,
};

/** The key the global budget counts on; one bucket for the whole process. */
export const JOIN_GLOBAL_KEY = 'all';
/** The key callers with no resolvable address share, so they cannot dodge. */
export const JOIN_UNKNOWN_IP_KEY = 'unknown-ip';

export interface CreateDepsOptions {
  readonly db: Database;
  readonly clock?: Clock;
  readonly ids?: IdGenerator;
  readonly tokens?: TokenGenerator;
  readonly random?: RandomIndex;
  readonly events?: EventPublisher;
  readonly realtime?: RealtimeHub;
  readonly push?: PushSender;
  readonly webPush?: WebPushSender | null;
  /** Smaller budgets for tests that would otherwise need hundreds of calls. */
  readonly joinLimits?: Partial<JoinLimitBudgets>;
}

export function createDeps(options: CreateDepsOptions): AppDeps {
  const { db } = options;
  const clock = options.clock ?? systemClock;
  const budgets: JoinLimitBudgets = { ...DEFAULT_JOIN_LIMITS, ...options.joinLimits };
  const windowMs = budgets.windowMs;

  return {
    repos: createRepositories(db),
    transaction: (body) => db.transaction((tx) => body(createRepositories(tx))),
    clock,
    ids: options.ids ?? uuidV7Ids,
    tokens: options.tokens ?? cryptoTokens,
    random: options.random ?? ((exclusiveMax) => randomInt(exclusiveMax)),
    events: options.events ?? noopEvents,
    realtime: options.realtime ?? createRealtimeHub(),
    push: options.push ?? createConsolePushSender(),
    webPush: options.webPush ?? null,
    limits: {
      byUser: createRateLimiter({ limit: budgets.user, windowMs, clock }),
      byIp: createRateLimiter({ limit: budgets.ip, windowMs, clock }),
      global: createRateLimiter({ limit: budgets.global, windowMs, clock }),
    },
  };
}
