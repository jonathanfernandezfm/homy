import type { LogSource } from '@hofy/domain';
import { parseQrPayload } from '@hofy/domain';
import type { AppDeps } from '../../platform/deps.js';
import { notFound } from '../../platform/errors.js';
import { type LogChoreResult, logChore } from './log-chore.js';

export interface LogByQrInput {
  /** The raw scan: a sticker URL, a `hofy://` deep link, or a bare token. */
  readonly token: string;
  readonly userId: string;
  readonly source: LogSource;
}

/**
 * A sticker is a public thing stuck to a cupboard, so the token only names the
 * chore — logging it still requires being an active member of that household,
 * which `logChore` proves.
 */
export async function logByQr(deps: AppDeps, input: LogByQrInput): Promise<LogChoreResult> {
  const token = parseQrPayload(input.token);
  if (token === null) throw notFound('chore_not_found');

  const chore = await deps.repos.chores.findByQrToken(token);
  if (chore === null) throw notFound('chore_not_found');

  return logChore(deps, { choreId: chore.id, userId: input.userId, source: input.source });
}
