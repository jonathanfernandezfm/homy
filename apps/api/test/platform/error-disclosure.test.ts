import { createTRPCClient, httpBatchLink, TRPCClientError } from '@trpc/client';
import superjson from 'superjson';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Auth } from '../../src/auth/auth.js';
import { createFakeClock } from '../../src/platform/clock.js';
import { type AppDeps, createDeps } from '../../src/platform/deps.js';
import { createFakeIds } from '../../src/platform/ids.js';
import { createFakeTokens } from '../../src/platform/tokens.js';
import type { AppRouter } from '../../src/router.js';
import { createServer } from '../../src/server.js';
import { seedHousehold } from '../households/fixtures.js';
import { createTestDatabase, type TestDatabase } from '../support/database.js';
import { createRecordingEvents } from '../support/events.js';
import { type Harness, TEST_NOW } from '../support/harness.js';
import { createRecordingPushSender } from '../support/push.js';

const ORIGIN = 'http://localhost:3000';

/** NUL, BEL, ESC and DEL, spelled out so the source stays plain text. */
const CONTROL_CHARACTERS = [0, 7, 27, 127].map((code) => String.fromCharCode(code));
/** An id with a NUL in it: Postgres refuses the statement outright. */
const NUL_ID = `abc${String.fromCharCode(0)}def`;

/** A session for `userId` without dragging better-auth into these tests. */
function authFor(userId: string): Auth {
  return {
    api: { getSession: () => Promise.resolve({ user: { id: userId } }) },
    handler: () => Promise.resolve(new Response(null, { status: 404 })),
  } as unknown as Auth;
}

function clientFor(deps: AppDeps, userId: string) {
  const app = createServer({ deps, auth: authFor(userId), trustedOrigins: [ORIGIN] });
  return createTRPCClient<AppRouter>({
    links: [
      httpBatchLink({
        url: `${ORIGIN}/trpc`,
        transformer: superjson,
        fetch: async (input, init) => app.request(new Request(String(input), init as RequestInit)),
      }),
    ],
  });
}

async function failureOf(promise: Promise<unknown>): Promise<TRPCClientError<AppRouter>> {
  const error = await promise.then(
    () => null,
    (caught: unknown) => caught,
  );
  expect(error, 'expected the call to fail').toBeInstanceOf(TRPCClientError);
  return error as TRPCClientError<AppRouter>;
}

let testDb: TestDatabase;
let harness: Harness;

beforeAll(async () => {
  testDb = await createTestDatabase();
});

afterAll(async () => {
  await testDb.close();
});

beforeEach(async () => {
  await testDb.reset();
  const clock = createFakeClock(TEST_NOW);
  const events = createRecordingEvents();
  const push = createRecordingPushSender();
  harness = {
    db: testDb.db,
    deps: createDeps({
      db: testDb.db,
      clock,
      ids: createFakeIds('id'),
      tokens: createFakeTokens(),
      events,
      push,
    }),
    clock,
    events,
    push,
    webPush: null,
    setInviteCodes: () => {},
  };
});

describe('ids the database would choke on', () => {
  it('answers a household id with a control character with BAD_REQUEST', async () => {
    const { owner } = await seedHousehold(harness);
    const client = clientFor(harness.deps, owner.user.id);

    const failure = await failureOf(client.households.get.query({ householdId: NUL_ID }));

    expect(failure.data?.code).toBe('BAD_REQUEST');
    expect(failure.data?.httpStatus).toBe(400);
  });

  it('says nothing about the query it did not run', async () => {
    const { owner } = await seedHousehold(harness);
    const client = clientFor(harness.deps, owner.user.id);

    const failure = await failureOf(client.households.get.query({ householdId: NUL_ID }));

    expect(failure.message).not.toMatch(/select|membership|\$1/i);
  });

  it.each(CONTROL_CHARACTERS)('refuses %o inside an id', async (control) => {
    const { owner, household } = await seedHousehold(harness);
    const client = clientFor(harness.deps, owner.user.id);

    const failure = await failureOf(
      client.households.get.query({ householdId: `${household.id}${control}` }),
    );

    expect(failure.data?.code).toBe('BAD_REQUEST');
  });

  // Every id a client can name reaches a `where` clause sooner or later, and a
  // NUL makes Postgres refuse the statement — a 500 carrying the failed SQL
  // where a 400 belongs. Each router rejects its own ids before that happens.
  it('refuses a NUL in every id a router takes, with BAD_REQUEST', async () => {
    const { household, owner } = await seedHousehold(harness);
    const client = clientFor(harness.deps, owner.user.id);
    const scoped = { householdId: household.id };

    const failures = await Promise.all(
      [
        client.chores.get.query({ ...scoped, choreId: NUL_ID }),
        client.chores.archive.mutate({ ...scoped, choreId: NUL_ID }),
        client.chores.setFavorite.mutate({ ...scoped, choreId: NUL_ID, isFavorite: true }),
        client.tracking.log.mutate({ choreId: NUL_ID, source: 'app' }),
        client.tracking.undo.mutate({ logId: NUL_ID }),
        client.tasks.pass.mutate({ taskId: NUL_ID }),
        client.points.ledger.query({ ...scoped, cursor: NUL_ID }),
        client.households.removeMember.mutate({ ...scoped, memberId: NUL_ID }),
      ].map((call) => failureOf(call)),
    );

    expect(failures.map((failure) => failure.data?.httpStatus)).toEqual(failures.map(() => 400));
    for (const failure of failures) expect(failure.message).not.toMatch(/select|insert|\$1/i);
  });

  it('refuses a NUL in a chore id the update procedure takes', async () => {
    const { household, owner } = await seedHousehold(harness);
    const client = clientFor(harness.deps, owner.user.id);

    const failure = await failureOf(
      client.chores.update.mutate({
        householdId: household.id,
        choreId: NUL_ID,
        name: 'Wash the dishes',
        iconKey: 'dishes',
        area: 'kitchen',
        points: 10,
        recurrence: null,
        assignment: { mode: 'anyone' },
        reminderTime: null,
      }),
    );

    expect(failure.data?.httpStatus).toBe(400);
  });

  it('still answers a well-formed id for a stranger with FORBIDDEN', async () => {
    const { household } = await seedHousehold(harness);
    const client = clientFor(harness.deps, 'someone-else');

    const failure = await failureOf(client.households.get.query({ householdId: household.id }));

    expect(failure.data?.code).toBe('FORBIDDEN');
    expect(failure.message).toBe('not_a_member');
  });
});

describe('an error nobody planned for', () => {
  /** Deps whose membership lookup fails the way a broken database would. */
  function brokenDeps(): AppDeps {
    const boom = new Error(
      'select "id" from "membership" where "user_id" = $1 -- /srv/homy/apps/api/src/secret.ts',
    );
    return {
      ...harness.deps,
      repos: {
        ...harness.deps.repos,
        members: {
          ...harness.deps.repos.members,
          findByHouseholdAndUser: () => Promise.reject(boom),
        },
      },
    };
  }

  it('answers a generic internal_error instead of the failed statement', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const client = clientFor(brokenDeps(), 'user-1');

    const failure = await failureOf(client.households.get.query({ householdId: 'household-1' }));

    expect(failure.data?.code).toBe('INTERNAL_SERVER_ERROR');
    expect(failure.message).toBe('internal_error');
    expect(failure.message).not.toMatch(/select|membership|\$1|secret\.ts/i);
  });

  it('never ships a stack trace, whatever NODE_ENV says', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const client = clientFor(brokenDeps(), 'user-1');

    const failure = await failureOf(client.households.get.query({ householdId: 'household-1' }));

    expect((failure.data as { stack?: string } | undefined)?.stack).toBeUndefined();
    expect(JSON.stringify(failure.shape)).not.toMatch(/apps[\\/]api[\\/]src|node_modules/);
  });

  it('carries no machine-readable reason a client could branch on', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const client = clientFor(brokenDeps(), 'user-1');

    const failure = await failureOf(client.households.get.query({ householdId: 'household-1' }));

    expect((failure.data as { reason?: string | null } | undefined)?.reason).toBeNull();
  });

  it('still logs the real failure for the operator', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    const client = clientFor(brokenDeps(), 'user-1');

    await failureOf(client.households.get.query({ householdId: 'household-1' }));

    const loggedArgs = logged.mock.calls.flat();
    expect(logged).toHaveBeenCalled();
    expect(loggedArgs.some((argument) => String(argument).includes('membership'))).toBe(true);
  });
});
