import { INVITE_CODE_ALPHABET, INVITE_CODE_LENGTH } from '@homy/domain';
import { afterAll, beforeAll, beforeEach } from 'vitest';
import { createFakeClock, type FakeClock } from '../../src/platform/clock.js';
import type { Database } from '../../src/platform/db/types.js';
import { type AppDeps, createDeps } from '../../src/platform/deps.js';
import { createFakeIds } from '../../src/platform/ids.js';
import { createFakeTokens } from '../../src/platform/tokens.js';
import { createTestDatabase, type TestDatabase } from './database.js';
import { createRecordingEvents, type RecordingEvents } from './events.js';

export const TEST_NOW = '2026-09-19T10:00:00.000Z';

export interface Harness {
  readonly db: Database;
  readonly deps: AppDeps;
  readonly clock: FakeClock;
  /** Every domain event the use-cases published during this test. */
  readonly events: RecordingEvents;
  /** Scripts the invite codes `create`/`regenerateInvite` will draw, in order. */
  setInviteCodes(codes: readonly string[]): void;
}

interface ScriptedRandom {
  codes: readonly string[];
  draws: number;
}

/**
 * Turns scripted invite codes into the `[0, 1)` stream `generateInviteCode`
 * consumes, so a test can force a code collision without stubbing the domain.
 */
function scriptedRandom(state: ScriptedRandom): () => number {
  return () => {
    const code = state.codes[Math.floor(state.draws / INVITE_CODE_LENGTH)];
    const charIndex = state.draws % INVITE_CODE_LENGTH;
    state.draws += 1;
    if (code === undefined) return Math.random();
    return INVITE_CODE_ALPHABET.indexOf(code.charAt(charIndex)) / INVITE_CODE_ALPHABET.length;
  };
}

/**
 * One fresh PGlite database per test file, truncated between tests, wired into
 * the same `AppDeps` the server builds. Register it at the top of a test file:
 * `const harness = useHarness();`
 */
export function useHarness(): () => Harness {
  let testDb: TestDatabase;
  let harness: Harness;
  const random: ScriptedRandom = { codes: [], draws: 0 };

  function build(): Harness {
    const clock = createFakeClock(TEST_NOW);
    const events = createRecordingEvents();
    random.codes = [];
    random.draws = 0;
    return {
      db: testDb.db,
      // Rebuilt per test so the in-memory rate limiters start empty too.
      deps: createDeps({
        db: testDb.db,
        clock,
        ids: createFakeIds('id'),
        tokens: createFakeTokens(),
        random: scriptedRandom(random),
        events,
      }),
      clock,
      events,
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
