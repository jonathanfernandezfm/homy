import type { Hono } from 'hono';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createAuth, SESSION_CHECK_MAX_REQUESTS } from '../../src/auth/auth.js';
import { createFakeClock } from '../../src/platform/clock.js';
import { loadConfig } from '../../src/platform/config.js';
import { createDeps } from '../../src/platform/deps.js';
import { createFakeIds } from '../../src/platform/ids.js';
import { createFakeTokens } from '../../src/platform/tokens.js';
import { createServer } from '../../src/server.js';
import { createTestDatabase, type TestDatabase } from '../support/database.js';

/**
 * `/get-session` is read on every launch, every window focus, every `online`
 * event and every Retry — by every phone in the house. Behind Docker they all
 * arrive from the bridge gateway's address, so they share one limiter bucket,
 * and the credential-door budget (10 in five minutes) or even the default one
 * (60 a minute) turns a busy minute into a 429 for the whole household.
 *
 * Reading a session is not a brute-forceable door: the caller's own signed
 * cookie is either valid or it is not, and there is nothing to enumerate. So it
 * gets its own, far wider, ceiling — wide enough that people never meet it,
 * finite so a looping client still cannot spin the database.
 *
 * The app's own half of this is `features/session/gate-state.ts`: a 429 is not
 * an answer about who is signed in, and must never sign anybody out.
 */

const DEFAULT_ENV = {
  DATABASE_URL: 'postgres://homy:homy@localhost:5432/homy',
  BETTER_AUTH_SECRET: 'jJ2v8sQ1pL6mZ0rT4yB7nX3wC5dF9gH1',
};

const config = loadConfig(DEFAULT_ENV);
const ORIGIN = config.publicUrl;

/** One address for every request, the way a whole household looks to Docker. */
const CONNECTION = {
  incoming: { socket: { remoteAddress: '198.51.100.9', remotePort: 5151, remoteFamily: 'IPv4' } },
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

function checkSession() {
  return app.request(`${ORIGIN}/api/auth/get-session`, { headers: { origin: ORIGIN } }, CONNECTION);
}

describe('rate limiting the session check', () => {
  it('lets one address read the session far more often than the default allows', async () => {
    const statuses: number[] = [];
    for (let attempt = 1; attempt <= SESSION_CHECK_MAX_REQUESTS + 1; attempt += 1) {
      statuses.push((await checkSession()).status);
    }

    // Everything up to the ceiling is answered, including the sixty-first
    // request — the one the default rule used to refuse.
    expect(statuses.slice(0, SESSION_CHECK_MAX_REQUESTS)).not.toContain(429);
    // And the ceiling is still a ceiling: a client in a loop is stopped.
    expect(statuses[SESSION_CHECK_MAX_REQUESTS]).toBe(429);
  });

  it('does not loosen the credential doors along with it', async () => {
    // The wide rule is keyed on the path, so signing in stays as narrow as it
    // was: eleven attempts from the same address is already too many.
    const statuses: number[] = [];
    for (let attempt = 1; attempt <= 11; attempt += 1) {
      const response = await app.request(
        `${ORIGIN}/api/auth/sign-in/email`,
        {
          method: 'POST',
          headers: { 'content-type': 'application/json', origin: ORIGIN },
          body: JSON.stringify({ email: 'nobody@homy.test', password: 'not-the-password' }),
        },
        CONNECTION,
      );
      statuses.push(response.status);
    }

    expect(statuses).toContain(429);
  });
});
