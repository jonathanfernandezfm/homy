import { createAuth } from '../auth/auth.js';
import { createConsolePushSender } from '../notifications/infra/console-push-sender.js';
import { createFakeClock } from '../platform/clock.js';
import { connectDatabase } from '../platform/db/client.js';
import { createDeps } from '../platform/deps.js';
import { createBetterAuthSeedUsers } from './auth-users.js';
import { SeedRefusal } from './guards.js';
import { runDemoSeed, type SeedOutcome } from './run.js';

function formatInvite(code: string): string {
  const half = Math.ceil(code.length / 2);
  return `${code.slice(0, half)}-${code.slice(half)}`;
}

/**
 * The password is printed once, at the very end. A generated one exists nowhere
 * else: lose this line and the only way back in is another seed.
 */
function print(outcome: SeedOutcome): void {
  const { report } = outcome;
  const lines = [
    '',
    `  ${report.householdName} — ${report.timezone}`,
    `  invite code   ${formatInvite(report.inviteCode)}`,
    `  history       ${report.from} → ${report.to}`,
    `  chores        ${report.choreCount}`,
    `  logs          ${report.logCount} active, ${report.undoneCount} undone`,
    `  passes        ${report.passCount}`,
    `  kudos         ${report.reactionCount}`,
    `  open tasks    ${report.openTaskCount} (${report.overdueCount} overdue today)`,
    report.streak === null
      ? '  streak        none'
      : `  streak        ${report.streak.choreName} ×${report.streak.length}`,
    '',
    '  Sign in with any of these:',
    ...report.people.map((person) => `    ${person.email}  (${person.locale})`),
    '',
    `  password      ${outcome.password}`,
    outcome.generatedPassword
      ? '                generated for this run and shown only here; set SEED_PASSWORD to choose your own'
      : '                from SEED_PASSWORD',
    '',
  ];
  for (const line of lines) console.log(line);
}

async function main(): Promise<void> {
  const now = new Date();
  const outcome = await runDemoSeed({
    env: process.env,
    argv: process.argv.slice(2),
    now,
    open: async (config) => {
      const connection = connectDatabase(config.databaseUrl);
      await connection.migrate();
      // One clock, shared: the script winds it forward and the use-cases read
      // it, so eight weeks of history are written as if they happened day by day.
      const clock = createFakeClock(now);
      return {
        db: connection.db,
        clock,
        deps: createDeps({
          db: connection.db,
          clock,
          // Nobody is notified about a chore somebody did six weeks ago.
          push: createConsolePushSender(),
        }),
        users: createBetterAuthSeedUsers(
          createAuth({
            db: connection.db,
            secret: config.authSecret,
            baseURL: config.publicUrl,
            trustedOrigins: config.authTrustedOrigins,
          }),
        ),
        close: () => connection.close(),
      };
    },
  });
  print(outcome);
}

try {
  await main();
} catch (error) {
  // A refusal is a decision, not a crash: one line and a non-zero exit. Anything
  // else keeps its stack trace, because anything else is a bug.
  if (!(error instanceof SeedRefusal)) throw error;
  console.error(error.message);
  process.exitCode = 1;
}
