import { serve } from '@hono/node-server';
import { createAuth } from './auth/auth.js';
import { createNotificationDispatcher } from './notifications/application/dispatch.js';
import { createPushSender, pushDeliveryNotice } from './notifications/infra/push-sender.js';
import { loadConfig } from './platform/config.js';
import { connectDatabase } from './platform/db/client.js';
import { createDeps } from './platform/deps.js';
import { createEventBus } from './platform/events.js';
import { createRepositories } from './platform/repositories.js';
import { startSchedulerRunner } from './platform/scheduler-runner.js';
import { createServer } from './server.js';
import { API_VERSION } from './version.js';

async function main(): Promise<void> {
  const config = loadConfig(process.env);
  const connection = connectDatabase(config.databaseUrl);

  await connection.migrate();

  // Use-cases publish onto the bus after they commit; the dispatcher turns what
  // happened into notifications. The sender is built first because a token Expo
  // has retired has to be forgotten, and that needs the repositories.
  const events = createEventBus();
  // Said out loud once, because the two deployments are otherwise
  // indistinguishable from the outside: both accept push tokens and compose
  // every notification, and only one of them sends anything.
  console.log(pushDeliveryNotice(config.expoAccessToken));
  const repositories = createRepositories(connection.db);
  const deps = createDeps({
    db: connection.db,
    events,
    push: createPushSender({
      accessToken: config.expoAccessToken,
      onDeviceNotRegistered: (token) => repositories.pushTokens.deleteByToken(token),
    }),
  });
  events.subscribe(createNotificationDispatcher(deps));

  const app = createServer({
    deps,
    auth: createAuth({
      db: connection.db,
      secret: config.authSecret,
      baseURL: config.publicUrl,
      trustedOrigins: config.authTrustedOrigins,
    }),
    trustedOrigins: config.trustedOrigins,
    trustProxy: config.trustProxy,
  });

  const scheduler = startSchedulerRunner({ deps, pool: connection.pool, immediate: true });

  const server = serve({ fetch: app.fetch, port: config.port }, (info) => {
    console.log(`Homy API v${API_VERSION} listening on http://localhost:${info.port}`);
  });

  const shutdown = (): void => {
    server.close(() => {
      void scheduler
        .stop()
        .then(() => connection.close())
        .then(() => process.exit(0));
    });
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

await main();
