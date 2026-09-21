import type { Hono } from 'hono';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createAuth } from '../../src/auth/auth.js';
import { createFakeClock } from '../../src/platform/clock.js';
import { APP_SCHEME_ORIGIN, loadConfig } from '../../src/platform/config.js';
import { createDeps } from '../../src/platform/deps.js';
import { createFakeIds } from '../../src/platform/ids.js';
import { createFakeTokens } from '../../src/platform/tokens.js';
import { createServer } from '../../src/server.js';
import { createTestDatabase, type TestDatabase } from '../support/database.js';

/**
 * The native app is the *only* client of a default self-host, and it does not
 * send a browser `Origin`: `@better-auth/expo` sends `expo-origin: homy://`,
 * which the server-side plugin promotes to `Origin` before better-auth's CSRF
 * check runs. So the app scheme has to be trusted out of the box — an operator
 * who never wrote a `TRUSTED_ORIGINS` line would otherwise get 403
 * `INVALID_ORIGIN` on the very first sign-up.
 *
 * These tests drive the real Hono app, the real better-auth handler and the
 * real expo plugin, configured the way `src/index.ts` configures them from a
 * bare environment. `advanced.disableOriginCheck` is pinned to `false` in
 * `createAuth`, so the check better-auth would skip under `NODE_ENV=test` is
 * genuinely exercised here.
 */

/** Exactly what a container gets with nothing but the two required variables. */
const DEFAULT_ENV = {
  DATABASE_URL: 'postgres://homy:homy@localhost:5432/homy',
  BETTER_AUTH_SECRET: 'jJ2v8sQ1pL6mZ0rT4yB7nX3wC5dF9gH1',
};

const config = loadConfig(DEFAULT_ENV);
const ORIGIN = config.publicUrl;

/** What `@hono/node-server` puts on the context for a real connection. */
const CONNECTION = {
  incoming: { socket: { remoteAddress: '198.51.100.7', remotePort: 4343, remoteFamily: 'IPv4' } },
};

let testDb: TestDatabase;
let app: Hono;

beforeAll(async () => {
  testDb = await createTestDatabase();
  app = createServer({
    deps: createDeps({
      db: testDb.db,
      clock: createFakeClock('2026-09-19T10:00:00.000Z'),
      ids: createFakeIds('id'),
      tokens: createFakeTokens(),
    }),
    auth: createAuth({
      db: testDb.db,
      secret: config.authSecret,
      baseURL: config.publicUrl,
      trustedOrigins: config.authTrustedOrigins,
    }),
    trustedOrigins: config.trustedOrigins,
  });
});

afterAll(async () => {
  await testDb.close();
});

beforeEach(async () => {
  await testDb.reset();
});

/**
 * A request shaped like the one the app makes: no `Origin` header at all, a
 * `expo-origin` naming the app's scheme, and no cookie on the first call.
 */
function fromTheApp(path: string, expoOrigin: string, body: Record<string, string>) {
  return app.request(
    `${ORIGIN}${path}`,
    {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'expo-origin': expoOrigin },
      body: JSON.stringify(body),
    },
    CONNECTION,
  );
}

const CREDENTIALS = { email: 'phone@homy.test', password: 'correct-horse-battery', name: 'Phone' };

describe('the native app against a default self-host', () => {
  it('signs up over expo-origin without TRUSTED_ORIGINS being set', async () => {
    const response = await fromTheApp('/api/auth/sign-up/email', APP_SCHEME_ORIGIN, CREDENTIALS);

    expect(response.status, await response.clone().text()).toBe(200);
  });

  it('signs in over expo-origin afterwards', async () => {
    expect(
      (await fromTheApp('/api/auth/sign-up/email', APP_SCHEME_ORIGIN, CREDENTIALS)).status,
    ).toBe(200);

    const response = await fromTheApp('/api/auth/sign-in/email', APP_SCHEME_ORIGIN, {
      email: CREDENTIALS.email,
      password: CREDENTIALS.password,
    });

    expect(response.status, await response.clone().text()).toBe(200);
    expect(response.headers.get('set-cookie')).not.toBeNull();
  });

  it('accepts the trailing-slash form `Linking.createURL` can produce', async () => {
    const response = await fromTheApp('/api/auth/sign-up/email', 'homy:///', CREDENTIALS);

    expect(response.status, await response.clone().text()).toBe(200);
  });

  it('still refuses a scheme that is not ours', async () => {
    const response = await fromTheApp('/api/auth/sign-up/email', 'evil://', CREDENTIALS);

    expect(response.status).toBe(403);
    expect(await response.text()).toContain('INVALID_ORIGIN');
  });

  it('still refuses a browser origin nobody trusts', async () => {
    const response = await app.request(
      `${ORIGIN}/api/auth/sign-up/email`,
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: 'https://evil.example' },
        body: JSON.stringify(CREDENTIALS),
      },
      CONNECTION,
    );

    expect(response.status).toBe(403);
  });
});
