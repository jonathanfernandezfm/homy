import type { Pool, PoolClient } from 'pg';
import type { SchedulerTickResult } from '../schedule/application/run-scheduler-tick.js';
import { runSchedulerTick } from '../schedule/application/run-scheduler-tick.js';
import type { AppDeps } from './deps.js';

/** One minute: fine enough for a reminder time, cheap enough to ignore. */
export const SCHEDULER_INTERVAL_MS = 60_000;

/**
 * Advisory lock id for "somebody is running the scheduler". Any constant works
 * as long as every instance uses the same one; this is `hofy` in hex, one past
 * the migration lock so the two never collide.
 */
export const SCHEDULER_LOCK_KEY = 0x686f_6d7a;

export interface SchedulerRunner {
  /**
   * Runs one tick now, under the lock. `null` means another instance was
   * already ticking, or this runner has been stopped.
   */
  tickOnce(): Promise<SchedulerTickResult | null>;
  /** Stops the timer and waits for a tick that is still in flight. */
  stop(): Promise<void>;
}

export interface SchedulerRunnerOptions {
  readonly deps: AppDeps;
  /** The pool the lock connection is taken from; it is released after each tick. */
  readonly pool: Pool;
  readonly intervalMs?: number;
  /** Whether to run a tick immediately instead of waiting out the first interval. */
  readonly immediate?: boolean;
  readonly log?: (message: string) => void;
  readonly onError?: (error: unknown) => void;
}

/** Releases the advisory lock, reporting rather than throwing its failure. */
async function releaseLock(client: PoolClient): Promise<unknown> {
  try {
    await client.query('select pg_advisory_unlock($1)', [SCHEDULER_LOCK_KEY]);
    return null;
  } catch (error) {
    return error;
  }
}

/**
 * One tick, guarded so that only one instance of the API ever runs it.
 *
 * The lock is taken on a connection of its own, because a session-level advisory
 * lock belongs to the session that took it — a pooled connection handed back
 * mid-tick would take the lock with it. `try` rather than plain
 * `pg_advisory_lock`: a second instance should get on with serving requests,
 * not queue up behind a tick it does not need to repeat.
 *
 * Whatever the tick does, the lock is released on the way out (the same
 * discipline as `db/migrate.ts`): a connection that cannot be told to unlock may
 * still be holding it, so it is destroyed rather than returned, which is what
 * actually ends that session — and whatever went wrong first is what the
 * operator gets to read.
 */
async function tickUnderLock(
  deps: AppDeps,
  pool: Pool,
  now: Date,
): Promise<SchedulerTickResult | null> {
  const client = await pool.connect();
  let holding = false;
  let failure: unknown = null;
  let result: SchedulerTickResult | null = null;

  try {
    const answer = await client.query<{ locked: boolean }>(
      'select pg_try_advisory_lock($1) as locked',
      [SCHEDULER_LOCK_KEY],
    );
    holding = answer.rows[0]?.locked === true;
    if (holding) result = await runSchedulerTick(deps, now);
  } catch (error) {
    failure = error;
  }

  const unlockFailure = holding ? await releaseLock(client) : null;
  client.release(unlockFailure !== null);

  if (failure !== null) throw failure;
  if (unlockFailure !== null) throw unlockFailure;
  return result;
}

function describe(result: SchedulerTickResult): string {
  return `materialized ${result.materializedChoreIds.length} task(s), reminded ${result.remindedTaskIds.length} task(s)`;
}

/**
 * The in-process scheduler (spec §2): one tick a minute, one instance at a time.
 *
 * A tick that overruns its interval is not joined by the next one — the timer
 * finds the previous tick still in flight and skips, so a slow database cannot
 * pile ticks on top of each other.
 */
export function startSchedulerRunner(options: SchedulerRunnerOptions): SchedulerRunner {
  const { deps, pool } = options;
  const log = options.log ?? ((message: string) => console.info(message));
  const onError = options.onError ?? ((error: unknown) => console.error('[scheduler]', error));
  let running: Promise<SchedulerTickResult | null> | null = null;
  let stopped = false;
  let first = true;

  const tickOnce = async (): Promise<SchedulerTickResult | null> => {
    if (stopped || running !== null) return null;

    const attempt = (async () => {
      try {
        const result = await tickUnderLock(deps, pool, deps.clock.now());
        if (result === null) return null;
        // Quiet by default: a tick that found nothing to do is not news, but the
        // first one is, because it is the proof the scheduler is alive.
        if (first || result.materializedChoreIds.length + result.remindedTaskIds.length > 0) {
          log(`[scheduler] tick: ${describe(result)}`);
        }
        return result;
      } catch (error) {
        onError(error);
        return null;
      } finally {
        first = false;
      }
    })();

    running = attempt;
    try {
      return await attempt;
    } finally {
      running = null;
    }
  };

  const timer = setInterval(() => void tickOnce(), options.intervalMs ?? SCHEDULER_INTERVAL_MS);
  // The HTTP server is what keeps this process alive; the scheduler must not
  // hold it open on its own once everything else has shut down.
  timer.unref();
  if (options.immediate === true) void tickOnce();

  return {
    tickOnce,
    stop: async () => {
      stopped = true;
      clearInterval(timer);
      await running;
    },
  };
}
