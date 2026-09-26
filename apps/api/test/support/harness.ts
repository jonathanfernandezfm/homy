import { randomInt } from 'node:crypto';
import { INVITE_CODE_ALPHABET, INVITE_CODE_LENGTH, type RandomIndex } from '@homy/domain';
import { afterAll, beforeAll, beforeEach } from 'vitest';
import { createNotificationDispatcher } from '../../src/notifications/application/dispatch.js';
import { createFakeClock, type FakeClock } from '../../src/platform/clock.js';
import type { Database } from '../../src/platform/db/types.js';
import { type AppDeps, createDeps } from '../../src/platform/deps.js';
import { createEventBus } from '../../src/platform/events.js';
import { createFakeIds } from '../../src/platform/ids.js';
import { createFakeTokens } from '../../src/platform/tokens.js';
import { createRealtimeHub } from '../../src/realtime/application/hub.js';
import { createTestDatabase, type TestDatabase } from './database.js';
import { createRecordingEvents, type RecordingEvents } from './events.js';
import {
  createRecordingPushSender,
  createRecordingWebPushSender,
  type RecordingPushSender,
  type RecordingWebPushSender,
} from './push.js';

export const TEST_NOW = '2026-09-19T10:00:00.000Z';

export interface Harness {
  readonly db: Database;
  readonly deps: AppDeps;
  readonly clock: FakeClock;
  /** Every domain event the use-cases published during this test. */
  readonly events: RecordingEvents;
  /** Every notification the dispatcher composed, instead of a phone. */
  readonly push: RecordingPushSender;
  /**
   * Every web notification the dispatcher composed, or `null` when the harness
   * runs as a deployment without VAPID keys — the default, as in production.
   */
  readonly webPush: RecordingWebPushSender | null;
  /** Scripts the invite codes `create`/`regenerateInvite` will draw, in order. */
  setInviteCodes(codes: readonly string[]): void;
}

interface ScriptedRandom {
  codes: readonly string[];
  draws: number;
}

/**
 * Turns scripted invite codes into the index stream `generateInviteCode`
 * consumes, so a test can force a code collision without stubbing the domain.
 * Once the script runs out the draws are random again.
 */
function scriptedRandom(state: ScriptedRandom): RandomIndex {
  return (exclusiveMax) => {
    const code = state.codes[Math.floor(state.draws / INVITE_CODE_LENGTH)];
    const charIndex = state.draws % INVITE_CODE_LENGTH;
    state.draws += 1;
    if (code === undefined) return randomInt(exclusiveMax);
    return INVITE_CODE_ALPHABET.indexOf(code.charAt(charIndex));
  };
}

/**
 * One fresh PGlite database per test file, truncated between tests, wired into
 * the same `AppDeps` the server builds. Register it at the top of a test file:
 * `const harness = useHarness();`
 */
export interface HarnessOptions {
  /** Runs as a deployment with VAPID keys set, so Web Push is on. */
  readonly webPush?: boolean;
}

export function useHarness(options: HarnessOptions = {}): () => Harness {
  let testDb: TestDatabase;
  let harness: Harness;
  const random: ScriptedRandom = { codes: [], draws: 0 };

  function build(): Harness {
    const clock = createFakeClock(TEST_NOW);
    const events = createRecordingEvents();
    const push = createRecordingPushSender();
    const webPush = options.webPush === true ? createRecordingWebPushSender() : null;
    random.codes = [];
    random.draws = 0;

    // The real wiring, not a stand-in: use-cases publish onto a bus, the
    // recorder remembers what was published and the dispatcher turns it into
    // notifications — so every test exercises the path production takes.
    const bus = createEventBus();
    bus.subscribe((event) => events.publish(event));
    const realtime = createRealtimeHub();
    bus.subscribe(realtime.relay);
    // Rebuilt per test so the in-memory rate limiters start empty too.
    const deps = createDeps({
      db: testDb.db,
      clock,
      ids: createFakeIds('id'),
      tokens: createFakeTokens(),
      random: scriptedRandom(random),
      events: bus,
      realtime,
      push,
      webPush,
    });
    bus.subscribe(createNotificationDispatcher(deps));

    return {
      db: testDb.db,
      deps,
      clock,
      events,
      push,
      webPush,
      setInviteCodes: (codes) => {
        random.codes = codes;
        random.draws = 0;
      },
    };
  }

  beforeAll(async () => {
    testDb = await createTestDatabase();
    harness = build();
  });

  afterAll(async () => {
    await testDb.close();
  });

  beforeEach(async () => {
    await testDb.reset();
    harness = build();
  });

  return () => harness;
}
