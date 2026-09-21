import { type LocalDate, toLocalDate } from '@hofy/domain';

/**
 * The points ledger, as the screen reads it.
 *
 * Balance is Σ delta (spec §3), and every line that moved it is here: a chore
 * logged, a pass paid for, a turn covered for somebody, a log taken back. The
 * screen's job is to make that arithmetic visible, so the entries are grouped by
 * the day they happened on — in the *household's* zone, like everything else
 * dated in this app — and each day carries what went in and what went out.
 *
 * Structural row shapes, plain functions, no React: the same arrangement the
 * feed uses, and for the same reason.
 */

export type PointsReasonShape = 'chore_log' | 'pass_spent' | 'pass_bonus' | 'undo';

export interface LedgerEntryRow {
  readonly id: string;
  /** Signed: positive is earned, negative is spent or reversed. */
  readonly delta: number;
  readonly reason: PointsReasonShape;
  readonly createdAt: Date;
  /** As stored (`chore.<catalogKey>`); `null` when the entry names no chore. */
  readonly choreName: string | null;
  readonly choreIconKey: string | null;
}

export interface LedgerPageShape {
  readonly entries: readonly LedgerEntryRow[];
  readonly nextCursor: string | null;
}

export interface LedgerPagesShape {
  readonly pages: readonly LedgerPageShape[];
}

/**
 * Every entry asked for so far, deduplicated by id.
 *
 * Same reason as the feed's: an entry written between one page and the next
 * shifts what follows the cursor, and one line of a ledger appearing twice is a
 * balance that does not add up.
 */
export function ledgerEntries(pages: LedgerPagesShape | undefined): readonly LedgerEntryRow[] {
  if (pages === undefined) return [];
  const seen = new Set<string>();
  const rows: LedgerEntryRow[] = [];
  for (const page of pages.pages) {
    for (const entry of page.entries) {
      if (seen.has(entry.id)) continue;
      seen.add(entry.id);
      rows.push(entry);
    }
  }
  return rows;
}

export interface LedgerDayGroup {
  readonly day: LocalDate;
  readonly entries: readonly LedgerEntryRow[];
  /** Sum of the positive deltas in the day. */
  readonly earned: number;
  /** Sum of the negative deltas, as a positive number. */
  readonly spent: number;
}

/**
 * The ledger cut into days, in the household's timezone, in the order the API
 * sent it. Each day carries its two totals, which is what makes a day of six
 * small logs and one expensive pass readable at a glance.
 */
export function groupLedgerByDay(
  entries: readonly LedgerEntryRow[],
  timezone: string,
): readonly LedgerDayGroup[] {
  const groups: { day: LocalDate; entries: LedgerEntryRow[]; earned: number; spent: number }[] = [];
  const byDay = new Map<string, (typeof groups)[number]>();

  for (const entry of entries) {
    const day = toLocalDate(entry.createdAt, timezone);
    let group = byDay.get(day);
    if (group === undefined) {
      group = { day, entries: [], earned: 0, spent: 0 };
      byDay.set(day, group);
      groups.push(group);
    }
    group.entries.push(entry);
    if (entry.delta >= 0) group.earned += entry.delta;
    else group.spent -= entry.delta;
  }

  return groups;
}
