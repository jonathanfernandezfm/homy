import type { AppDeps } from '../../platform/deps.js';
import type { LedgerPage } from './ports.js';

/** One screenful; the client asks for the next one with `nextCursor`. */
const PAGE_SIZE = 30;

export interface ListLedgerInput {
  readonly householdId: string;
  /** The caller's membership: a ledger is private to the member it belongs to. */
  readonly memberId: string;
  readonly cursor?: string | null;
  readonly limit?: number;
}

export async function listLedger(deps: AppDeps, input: ListLedgerInput): Promise<LedgerPage> {
  return deps.repos.points.listForMember({
    householdId: input.householdId,
    memberId: input.memberId,
    limit: input.limit ?? PAGE_SIZE,
    cursor: input.cursor ?? null,
  });
}
