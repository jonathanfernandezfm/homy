import { trpcServer } from '@hono/trpc-server';
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import type { Auth } from './auth/auth.js';
import { resolveUserId } from './auth/session.js';
import type { AppDeps } from './platform/deps.js';
import { appRouter } from './router.js';
import { API_VERSION } from './version.js';

export interface ServerOptions {
  readonly deps: AppDeps;
  readonly auth: Auth;
  readonly trustedOrigins: readonly string[];
  readonly version?: string;
}

/**
 * The HTTP surface, built from its dependencies so tests can drive the whole
 * app — auth included — through `app.request()` without opening a socket.
 */
export function createServer({ deps, auth, trustedOrigins, version }: ServerOptions): Hono {
  const app = new Hono();

  app.use(
    '*',
    cors({
      origin: [...trustedOrigins],
      credentials: true,
      allowHeaders: ['Content-Type', 'Authorization'],
      allowMethods: ['GET', 'POST', 'OPTIONS'],
    }),
  );

  app.get('/health', (c) => c.json({ status: 'ok', version: version ?? API_VERSION }));

  app.on(['GET', 'POST'], '/api/auth/*', (c) => auth.handler(c.req.raw));

  app.use(
    '/trpc/*',
    trpcServer({
      router: appRouter,
      endpoint: '/trpc',
      createContext: async (_opts, c) => ({
        deps,
        userId: await resolveUserId(auth, c.req.raw.headers),
      }),
    }),
  );

  return app;
}
