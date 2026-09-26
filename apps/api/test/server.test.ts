import { createTRPCClient, httpBatchLink, TRPCClientError } from '@trpc/client';
import { sql } from 'drizzle-orm';
import type { Hono } from 'hono';
import superjson from 'superjson';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createAuth } from '../src/auth/auth.js';
import { createFakeClock } from '../src/platform/clock.js';
import { loadConfig } from '../src/platform/config.js';
import { session, user } from '../src/platform/db/schema.js';
import { type AppDeps, createDeps } from '../src/platform/deps.js';
import { createEventBus, type EventBus } from '../src/platform/events.js';
import { createFakeIds } from '../src/platform/ids.js';
import { createFakeTokens } from '../src/platform/tokens.js';
import { createRealtimeHub } from '../src/realtime/application/hub.js';
import { type AppRouter, appRouter } from '../src/router.js';
import { createServer } from '../src/server.js';
import { createTestDatabase, type TestDatabase } from './support/database.js';

const ORIGIN = 'http://localhost:3000';

/**
 * What `@hono/node-server` puts on the context for a real connection. Passing
 * it to `app.request` gives these in-process requests a socket address, which
 * is what the API keys its rate limits on when `TRUST_PROXY` is off.
 */
const CONNECTION = {
  incoming: { socket: { remoteAddress: '198.51.100.4', remotePort: 4242, remoteFamily: 'IPv4' } },
};

let testDb: TestDatabase;
let app: Hono;
let bus: EventBus;
let deps: AppDeps;

beforeAll(async () => {
  testDb = await createTestDatabase();
  // Wired like `src/index.ts`, so a published event reaches an open stream.
  bus = createEventBus();
  const realtime = createRealtimeHub();
  bus.subscribe(realtime.relay);
  deps = createDeps({
    db: testDb.db,
    clock: createFakeClock('2026-09-19T10:00:00.000Z'),
    ids: createFakeIds('id'),
    tokens: createFakeTokens(),
    events: bus,
    realtime,
  });
  app = createServer({
    deps,
    auth: createAuth({
      db: testDb.db,
      secret: 'test-secret-that-is-long-enough',
      baseURL: ORIGIN,
      trustedOrigins: [ORIGIN],
    }),
    trustedOrigins: [ORIGIN],
    version: '9.9.9',
  });
});

afterAll(async () => {
  await testDb.close();
});

beforeEach(async () => {
  await testDb.reset();
});

/** A tRPC client that speaks to the Hono app in-process, carrying a cookie. */
function clientWithCookie(cookie: string | null) {
  return createTRPCClient<AppRouter>({
    links: [
      httpBatchLink({
        url: `${ORIGIN}/trpc`,
        transformer: superjson,
        fetch: async (input, init) => {
          const request = new Request(String(input), init as RequestInit);
          if (cookie !== null) request.headers.set('cookie', cookie);
          return app.request(request);
        },
      }),
    ],
  });
}

interface SignUpResult {
  readonly cookie: string;
  readonly userId: string;
}

async function signUp(email: string, name: string): Promise<SignUpResult> {
  const response = await app.request(`${ORIGIN}/api/auth/sign-up/email`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: ORIGIN },
    body: JSON.stringify({ email, password: 'correct-horse-battery', name }),
  });

  expect(response.status, await response.clone().text()).toBe(200);
  const setCookie = response.headers.get('set-cookie');
  if (setCookie === null) throw new Error('better-auth returned no session cookie');
  const body = (await response.json()) as { user: { id: string } };

  return { cookie: setCookie.split(';')[0] ?? '', userId: body.user.id };
}

describe('GET /health', () => {
  it('reports ok with the running version', async () => {
    const response = await app.request(`${ORIGIN}/health`);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: 'ok', version: '9.9.9' });
  });
});

describe('GET /q/:token', () => {
  it('bounces a scanned sticker into the app with a friendly fallback', async () => {
    const response = await app.request(`${ORIGIN}/q/qrtoken000000000001`);
    const html = await response.text();

    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toContain('text/html');
    expect(html).toContain('homy://q/qrtoken000000000001');
    expect(html).toContain('Open Homy to log this chore');
    expect(html).toContain('#F7F1DF');
  });

  it('tells nobody anything about the chore behind the token', async () => {
    const { cookie } = await signUp('sticker@homy.test', 'Sticker');
    const client = clientWithCookie(cookie);
    const created = await client.households.create.mutate({
      name: 'Casa Verde',
      timezone: 'Europe/Madrid',
      catalogKeys: [],
    });
    const chore = await client.chores.create.mutate({
      householdId: created.household.id,
      name: 'Secret chore',
      iconKey: 'dishes',
      area: 'kitchen',
      points: 10,
      assignment: { mode: 'anyone' },
    });

    const html = await (await app.request(`${ORIGIN}/q/${chore.chore.qrToken}`)).text();

    expect(html).not.toContain('Secret chore');
    expect(html).not.toContain('Casa Verde');
  });

  it('answers a token that is not a token with a 404 page', async () => {
    const response = await app.request(`${ORIGIN}/q/nope`);

    expect(response.status).toBe(404);
    expect(await response.text()).toContain('This sticker is not ours');
  });
});

/**
 * A deployment that also hosts the Expo web build, configured the way
 * `src/index.ts` configures it: one `WEB_APP_URL` is all the operator writes,
 * and the browser origin it names has to reach both CORS and better-auth.
 */
describe('a deployment hosting the web build', () => {
  const WEB_APP_URL = 'https://app.homy.example.com';
  let webApp: Hono;

  beforeAll(() => {
    const config = loadConfig({
      DATABASE_URL: 'postgres://homy:homy@localhost:5432/homy',
      BETTER_AUTH_SECRET: 'jJ2v8sQ1pL6mZ0rT4yB7nX3wC5dF9gH1',
      PUBLIC_URL: ORIGIN,
      WEB_APP_URL,
    });

    webApp = createServer({
      deps: createDeps({
        db: testDb.db,
        clock: createFakeClock('2026-09-19T10:00:00.000Z'),
        ids: createFakeIds('web'),
        tokens: createFakeTokens(),
      }),
      auth: createAuth({
        db: testDb.db,
        secret: config.authSecret,
        baseURL: config.publicUrl,
        trustedOrigins: config.authTrustedOrigins,
      }),
      trustedOrigins: config.trustedOrigins,
      webAppUrl: config.webAppUrl,
    });
  });

  it('answers the web origin as allowed by CORS', async () => {
    const response = await webApp.request(
      `${ORIGIN}/health`,
      { headers: { origin: WEB_APP_URL } },
      CONNECTION,
    );

    expect(response.headers.get('access-control-allow-origin')).toBe(WEB_APP_URL);
  });

  it('lets the web build sign a user up from its own origin', async () => {
    const response = await webApp.request(
      `${ORIGIN}/api/auth/sign-up/email`,
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: WEB_APP_URL },
        body: JSON.stringify({
          email: 'browser@homy.test',
          password: 'correct-horse-battery',
          name: 'Browser',
        }),
      },
      CONNECTION,
    );

    expect(response.status, await response.clone().text()).toBe(200);
  });

  it('offers the browser road on the sticker landing page', async () => {
    const html = await (await webApp.request(`${ORIGIN}/q/qrtoken000000000001`)).text();

    expect(html).toContain(`${WEB_APP_URL}/q/qrtoken000000000001`);
    expect(html).toContain('Continue in the browser');
    expect(html).toContain('homy://q/qrtoken000000000001');
  });

  it('leaves that origin untrusted on a deployment without a web build', async () => {
    const response = await app.request(
      `${ORIGIN}/health`,
      { headers: { origin: WEB_APP_URL } },
      CONNECTION,
    );

    expect(response.headers.get('access-control-allow-origin')).not.toBe(WEB_APP_URL);
  });
});

describe('auth wiring', () => {
  it('signs a user up and lets the resulting session reach an authed procedure', async () => {
    const { cookie, userId } = await signUp('ada@homy.test', 'Ada');

    const profile = await clientWithCookie(cookie).me.get.query();

    expect(profile).toMatchObject({
      id: userId,
      name: 'Ada',
      email: 'ada@homy.test',
      avatarKey: 'cat',
      locale: 'en',
    });
  });

  it('carries a session through a whole create-then-join flow', async () => {
    const owner = await signUp('owner@homy.test', 'Owner');
    const guest = await signUp('guest@homy.test', 'Guest');

    const created = await clientWithCookie(owner.cookie).households.create.mutate({
      name: 'Casa Verde',
      timezone: 'Europe/Madrid',
      catalogKeys: ['wash-dishes', 'feed-pets'],
    });
    expect(created.choresCreated).toBe(2);

    const guestClient = clientWithCookie(guest.cookie);
    await guestClient.households.join.mutate({ code: created.household.inviteCode });
    const members = await guestClient.households.members.query({
      householdId: created.household.id,
    });

    expect(members.map((member) => member.name)).toEqual(['Owner', 'Guest']);
    expect(created.household.createdAt).toBeInstanceOf(Date);
  });

  it('rejects an anonymous tRPC call with UNAUTHORIZED and a readable reason', async () => {
    const error = await clientWithCookie(null)
      .me.get.query()
      .then(
        () => null,
        (caught: unknown) => caught,
      );

    expect(error).toBeInstanceOf(TRPCClientError);
    const failure = error as TRPCClientError<AppRouter>;
    expect(failure.data?.code).toBe('UNAUTHORIZED');
    expect((failure.data as { reason?: string } | undefined)?.reason).toBe('not_authenticated');
  });

  it('refuses a session cookie that was never issued', async () => {
    const error = await clientWithCookie('better-auth.session_token=forged')
      .me.get.query()
      .then(
        () => null,
        (caught: unknown) => caught,
      );

    expect((error as TRPCClientError<AppRouter>).data?.code).toBe('UNAUTHORIZED');
  });

  it('refuses a session that has expired', async () => {
    const { cookie } = await signUp('expired@homy.test', 'Expired');
    expect(await clientWithCookie(cookie).me.get.query()).toMatchObject({ name: 'Expired' });

    await testDb.db
      .update(session)
      .set({ expiresAt: new Date('2020-01-01T00:00:00.000Z') })
      .where(sql`true`);

    const error = await clientWithCookie(cookie)
      .me.get.query()
      .then(
        () => null,
        (caught: unknown) => caught,
      );

    expect((error as TRPCClientError<AppRouter>).data?.code).toBe('UNAUTHORIZED');
  });

  it('refuses a session the user signed out of', async () => {
    const { cookie } = await signUp('bye@homy.test', 'Bye');

    const signedOut = await app.request(`${ORIGIN}/api/auth/sign-out`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: ORIGIN, cookie },
      body: '{}',
    });
    expect(signedOut.status, await signedOut.clone().text()).toBe(200);

    const error = await clientWithCookie(cookie)
      .me.get.query()
      .then(
        () => null,
        (caught: unknown) => caught,
      );

    expect((error as TRPCClientError<AppRouter>).data?.code).toBe('UNAUTHORIZED');
  });
});

describe('origins the API does not know', () => {
  it('refuses a cookie-carrying request posted from an origin nobody trusts', async () => {
    const { cookie } = await signUp('victim@homy.test', 'Victim');

    // The shape of a cross-site request that rides on a victim's cookies.
    const response = await app.request(
      `${ORIGIN}/api/auth/sign-up/email`,
      {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          origin: 'https://evil.example',
          cookie,
        },
        body: JSON.stringify({
          email: 'evil@homy.test',
          password: 'correct-horse-battery',
          name: 'Evil',
        }),
      },
      CONNECTION,
    );

    expect(response.status).toBe(403);
    expect((await testDb.db.select().from(user)).map((row) => row.email)).toEqual([
      'victim@homy.test',
    ]);
  });

  it('does not echo an untrusted origin back as allowed', async () => {
    const response = await app.request(
      `${ORIGIN}/health`,
      { headers: { origin: 'https://evil.example' } },
      CONNECTION,
    );

    expect(response.headers.get('access-control-allow-origin')).not.toBe('https://evil.example');
  });
});

describe('rate limiting the credential doors', () => {
  /** One wrong password attempt, announcing whatever forwarded address it likes. */
  function attemptSignIn(forwardedFor: string) {
    return app.request(
      `${ORIGIN}/api/auth/sign-in/email`,
      {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          origin: ORIGIN,
          'x-forwarded-for': forwardedFor,
        },
        body: JSON.stringify({ email: 'nobody@homy.test', password: 'not-the-password' }),
      },
      CONNECTION,
    );
  }

  it('answers 429 and cannot be dodged by rotating X-Forwarded-For', async () => {
    const statuses: number[] = [];
    // Every attempt claims a different client address; with TRUST_PROXY off
    // they all belong to the one socket they actually came from.
    for (let attempt = 1; attempt <= 12; attempt += 1) {
      statuses.push((await attemptSignIn(`203.0.113.${attempt}`)).status);
    }

    expect(statuses.slice(0, 10)).not.toContain(429);
    expect(statuses.slice(10)).toEqual([429, 429]);
  });
});

/** Reads a server-sent event stream until an event matching `found` arrives. */
async function readUntil(
  reader: ReadableStreamDefaultReader<Uint8Array>,
  found: (event: string) => boolean,
): Promise<string> {
  const decoder = new TextDecoder();
  let buffered = '';
  const seen: string[] = [];
  for (;;) {
    const { done, value } = await reader.read();
    if (done) throw new Error(`stream ended before the expected event; saw: ${seen.join(' | ')}`);
    buffered += decoder.decode(value, { stream: true });
    // Events are separated by a blank line; tRPC adds one more, hence the trim.
    const events = buffered.split('\n\n');
    buffered = events.pop() ?? '';
    for (const event of events.map((raw) => raw.trim()).filter((raw) => raw !== '')) {
      if (found(event)) return event;
      seen.push(event);
    }
  }
}

describe('realtime.events over SSE', () => {
  function openStream(householdId: string, cookie: string, abort: AbortController) {
    const input = encodeURIComponent(JSON.stringify(superjson.serialize({ householdId })));
    return app.request(
      new Request(`${ORIGIN}/trpc/realtime.events?input=${input}`, {
        headers: { cookie, accept: 'text/event-stream', origin: ORIGIN },
        signal: abort.signal,
      }),
    );
  }

  it('streams a change signal to a member through the real HTTP stack', async () => {
    const { cookie } = await signUp('stream@homy.test', 'Stream');
    const created = await clientWithCookie(cookie).households.create.mutate({
      name: 'Casa Verde',
      timezone: 'Europe/Madrid',
      catalogKeys: [],
    });
    const householdId = created.household.id;
    const abort = new AbortController();

    const response = await openStream(householdId, cookie, abort);
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toContain('text/event-stream');
    expect(response.headers.get('access-control-allow-origin')).toBe(ORIGIN);
    expect(response.headers.get('x-accel-buffering')).toBe('no');
    const reader = (response.body as ReadableStream<Uint8Array>).getReader();
    await readUntil(reader, (event) => event.startsWith('event: connected'));

    await bus.publish({
      type: 'day_planned',
      householdId,
      plannerMemberId: created.member.id,
      assigneeId: created.member.id,
      choreIds: [],
      taskIds: [],
      plannedOn: '2026-09-19',
      plannedAt: new Date('2026-09-19T10:00:00.000Z'),
    });
    const data = await readUntil(reader, (event) => event.startsWith('data:'));

    expect(superjson.deserialize(JSON.parse(data.slice('data:'.length)))).toEqual({
      householdId,
      scopes: ['tasks'],
    });

    abort.abort();
    await reader.cancel().catch(() => {});
    await vi.waitFor(() => expect(deps.realtime.listeners(householdId)).toBe(0));
  });

  it('answers a non-member with an error event instead of a stream of signals', async () => {
    const owner = await signUp('keeper@homy.test', 'Keeper');
    const stranger = await signUp('peeker@homy.test', 'Peeker');
    const created = await clientWithCookie(owner.cookie).households.create.mutate({
      name: 'Casa Verde',
      timezone: 'Europe/Madrid',
      catalogKeys: [],
    });
    const abort = new AbortController();

    const response = await openStream(created.household.id, stranger.cookie, abort);
    const reader = (response.body as ReadableStream<Uint8Array>).getReader();
    const error = await readUntil(reader, (event) => event.startsWith('event: serialized-error'));

    expect(error).toContain('not_a_member');
    expect(deps.realtime.listeners(created.household.id)).toBe(0);
    abort.abort();
  });

  it('keeps idle streams alive with pings', () => {
    expect(appRouter._def._config.sse?.ping).toMatchObject({ enabled: true });
  });
});
