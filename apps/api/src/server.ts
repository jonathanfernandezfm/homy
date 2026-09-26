import { isQrToken } from '@homy/domain';
import { getConnInfo } from '@hono/node-server/conninfo';
import { trpcServer } from '@hono/trpc-server';
import { type Context, Hono } from 'hono';
import { cors } from 'hono/cors';
import type { Auth } from './auth/auth.js';
import { resolveUserId } from './auth/session.js';
import { renderQrLanding, renderQrNotFound } from './chores/infra/qr-landing.js';
import { CLIENT_IP_HEADER, resolveClientIp } from './platform/client-ip.js';
import type { AppDeps } from './platform/deps.js';
import { appRouter } from './router.js';
import { API_VERSION } from './version.js';

export interface ServerOptions {
  readonly deps: AppDeps;
  readonly auth: Auth;
  /**
   * The browser origins CORS answers for. Deliberately narrower than what
   * better-auth trusts: the app's `homy://` scheme reaches auth through
   * `expo-origin`, and no browser ever sends it as an `Origin`.
   */
  readonly trustedOrigins: readonly string[];
  /**
   * `WEB_APP_URL`, or `null` when no web build is hosted. It only changes where
   * a scanned sticker can send a phone; its origin reaches CORS and auth
   * through `trustedOrigins`, like any other browser origin.
   */
  readonly webAppUrl?: string | null;
  /** `TRUST_PROXY`; off means forwarding headers are ignored entirely (§7). */
  readonly trustProxy?: boolean;
  readonly version?: string;
}

/** The peer address of the connection, or `null` when there is no socket. */
function socketAddress(c: Context): string | null {
  try {
    return getConnInfo(c).remote.address ?? null;
  } catch {
    // An in-process request (`app.request()`) has no connection to ask.
    return null;
  }
}

/**
 * Hands the resolved address to better-auth on a header of our own, and drops
 * any copy the caller sent: better-auth reads exactly this header, so its rate
 * limiter and ours end up keyed on the same client.
 */
function withClientIp(request: Request, clientIp: string | null): Request {
  const headers = new Headers(request.headers);
  headers.delete(CLIENT_IP_HEADER);
  if (clientIp !== null) headers.set(CLIENT_IP_HEADER, clientIp);
  return new Request(request, { headers });
}

/**
 * The HTTP surface, built from its dependencies so tests can drive the whole
 * app — auth included — through `app.request()` without opening a socket.
 */
export function createServer({
  deps,
  auth,
  trustedOrigins,
  webAppUrl = null,
  trustProxy = false,
  version,
}: ServerOptions): Hono {
  const app = new Hono();

  const clientIpOf = (c: Context): string | null =>
    resolveClientIp({
      headers: c.req.raw.headers,
      remoteAddress: socketAddress(c),
      trustProxy,
    });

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

  // The address printed on a sticker. It is deliberately anonymous: it bounces
  // into the app and never touches the database, so scanning a stranger's
  // cupboard reveals nothing.
  app.get('/q/:token', (c) => {
    const token = c.req.param('token');
    if (!isQrToken(token)) return c.html(renderQrNotFound(), 404);
    return c.html(renderQrLanding(token, webAppUrl));
  });

  app.on(['GET', 'POST'], '/api/auth/*', (c) =>
    auth.handler(withClientIp(c.req.raw, clientIpOf(c))),
  );

  app.use(
    '/trpc/*',
    trpcServer({
      router: appRouter,
      endpoint: '/trpc',
      createContext: async (_opts, c) => ({
        deps,
        userId: await resolveUserId(auth, c.req.raw.headers),
        clientIp: clientIpOf(c),
      }),
    }),
  );

  return app;
}
