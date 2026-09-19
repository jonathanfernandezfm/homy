import { serve } from '@hono/node-server';
import { createAuth } from './auth/auth.js';
import { loadConfig } from './platform/config.js';
import { connectDatabase } from './platform/db/client.js';
import { createDeps } from './platform/deps.js';
import { createServer } from './server.js';
import { API_VERSION } from './version.js';

async function main(): Promise<void> {
  const config = loadConfig(process.env);
  const connection = connectDatabase(config.databaseUrl);

  await connection.migrate();

  const app = createServer({
    deps: createDeps({ db: connection.db }),
    auth: createAuth({
      db: connection.db,
      secret: config.authSecret,
      baseURL: config.publicUrl,
      trustedOrigins: config.trustedOrigins,
    }),
    trustedOrigins: config.trustedOrigins,
    trustProxy: config.trustProxy,
  });

  const server = serve({ fetch: app.fetch, port: config.port }, (info) => {
    console.log(`Homy API v${API_VERSION} listening on http://localhost:${info.port}`);
  });

  const shutdown = (): void => {
    server.close(() => {
      void connection.close().then(() => process.exit(0));
    });
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

await main();
