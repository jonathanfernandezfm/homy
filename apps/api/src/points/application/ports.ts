import type { IconKey } from '@hofy/domain';
import type { PointsReason } from '../../platform/db/schema.js';

export interface PointsEntryRecord {
  readonly id: string;
  readonly householdId: string;
  readonly memberId: string;
  readonly delta: number;
  readonly reason: PointsReason;
  /** The log or task that caused the entry, so the ledger can name it. */
  readonly refId: string | null;
  readonly createdAt: Date;
}

export interface NewPointsEntry {
  readonly id: string;
  readonly householdId: string;
  readonly memberId: string;
  readonly delta: number;
  readonly reason: PointsReason;
  readonly refId: string | null;
  readonly createdAt: Date;
}

/** A ledger line with the chore it came from, when it came from one. */
export interface LedgerEntry extends PointsEntryRecord {
  readonly choreId: string | null;
  readonly choreName: string | null;
  readonly choreIconKey: IconKey | null;
}

export interface LedgerPage {
  readonly entries: readonly LedgerEntry[];
  /** Pass back as `cursor` to read the next page; `null` at the end. */
  readonly nextCursor: string | null;
}

export interface LedgerQuery {
  readonly householdId: string;
  readonly memberId: string;
  readonly limit: number;
  readonly cursor?: string | null;
}

export interface PointsRepository {
  insert(entry: NewPointsEntry): Promise<PointsEntryRecord>;
  balanceOf(memberId: string): Promise<number>;
  /** One member's own ledger, newest first. */
  listForMember(query: LedgerQuery): Promise<LedgerPage>;
}
