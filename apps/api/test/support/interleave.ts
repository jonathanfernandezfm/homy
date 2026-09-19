import type { Pool } from 'pg';
import type { Database } from '../../src/platform/db/types.js';
import type { AppDeps, Repositories } from '../../src/platform/deps.js';
import { createRepositories } from '../../src/platform/repositories.js';

/**
 * A step of one transaction, held open on purpose.
 *
 * Two writers launched together overlap only by luck, and a lock-ordering proof
 * that depends on luck proves nothing when it passes. Holding one writer still
 * at a named step, letting the other reach the lock it will contend for, and
 * only then releasing the first makes the interleaving the test is about the
 * one that actually happens — every run.
 */
export interface Pause {
  /** Resolves once the transaction has arrived at the hooked step. */
  readonly reached: Promise<void>;
  /** The hook itself: announces the arrival, then waits to be let go. */
  hold(): Promise<void>;
  /** Lets the held transaction carry on. */
  release(): void;
}

export function createPause(): Pause {
  let announce = (): void => {};
  let open = (): void => {};
  const reached = new Promise<void>((resolve) => {
    announce = resolve;
  });
  const released = new Promise<void>((resolve) => {
    open = resolve;
  });
  let holding = false;

  return {
    reached,
    hold: async () => {
      // Only the first arrival waits; a step a use-case repeats runs straight
      // through rather than deadlocking the test itself.
      if (holding) return;
      holding = true;
      announce();
      await released;
    },
    release: () => open(),
  };
}

/** The steps a test can hold a transaction at, named after what has just happened. */
export interface TransactionHooks {
  readonly afterInviteLookup?: () => Promise<void>;
  readonly afterMemberLock?: () => Promise<void>;
  readonly afterChoreLock?: () => Promise<void>;
  readonly afterBalanceRead?: () => Promise<void>;
  readonly beforeTaskDelete?: () => Promise<void>;
  readonly beforeTaskComplete?: () => Promise<void>;
}

function hooked(repos: Repositories, hooks: TransactionHooks): Repositories {
  return {
    ...repos,
    households: {
      ...repos.households,
      findByInviteCode: async (inviteCode) => {
        const found = await repos.households.findByInviteCode(inviteCode);
        await hooks.afterInviteLookup?.();
        return found;
      },
    },
    members: {
      ...repos.members,
      lockById: async (id) => {
        const locked = await repos.members.lockById(id);
        await hooks.afterMemberLock?.();
        return locked;
      },
    },
    chores: {
      ...repos.chores,
      lockById: async (id) => {
        const locked = await repos.chores.lockById(id);
        await hooks.afterChoreLock?.();
        return locked;
      },
    },
    points: {
      ...repos.points,
      balanceOf: async (memberId) => {
        const balance = await repos.points.balanceOf(memberId);
        await hooks.afterBalanceRead?.();
        return balance;
      },
    },
    tasks: {
      ...repos.tasks,
      deleteById: async (id) => {
        await hooks.beforeTaskDelete?.();
        await repos.tasks.deleteById(id);
      },
      complete: async (id, completedLogId) => {
        await hooks.beforeTaskComplete?.();
        return repos.tasks.complete(id, completedLogId);
      },
    },
  };
}

/** The same dependencies, with one step of every transaction able to be held open. */
export function pausableDeps(deps: AppDeps, db: Database, hooks: TransactionHooks): AppDeps {
  return {
    ...deps,
    transaction: (body) => db.transaction((tx) => body(hooked(createRepositories(tx), hooks))),
  };
}

const POLL_INTERVAL_MS = 20;

/**
 * Waits until some backend is parked on a row lock, which is how a test knows
 * the second writer has reached the lock the first one is holding. Reports
 * whether it happened rather than throwing: a writer that never blocks is the
 * very thing a red test is demonstrating.
 */
export async function waitUntilBlocked(pool: Pool, timeoutMs: number): Promise<boolean> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const waiting = await pool.query<{ waiting: number }>(
      `select count(*)::int as waiting from pg_stat_activity
       where datname = current_database() and wait_event_type = 'Lock'`,
    );
    if ((waiting.rows[0]?.waiting ?? 0) > 0) return true;
    await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
  }
  return false;
}

/** Postgres' code for "I broke this cycle for you", which reaches a caller as a 500. */
const DEADLOCK_DETECTED = '40P01';

export function isDeadlock(error: unknown): boolean {
  const code = (error as { code?: unknown } | null | undefined)?.code;
  if (code === DEADLOCK_DETECTED) return true;
  return /deadlock detected/i.test(String((error as { message?: unknown })?.message ?? ''));
}

/** Every deadlock among a batch of settled writers, so a failure names them. */
export function deadlocksAmong(outcomes: readonly PromiseSettledResult<unknown>[]): unknown[] {
  return outcomes.flatMap((outcome) =>
    outcome.status === 'rejected' && isDeadlock(outcome.reason) ? [String(outcome.reason)] : [],
  );
}
