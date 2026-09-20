import type { TFunction } from 'i18next';
import { describe, expect, it } from 'vitest';
import { ledgerDeltaLabel, ledgerReasonLabel } from '../src/features/points/ledger-labels';
import {
  groupLedgerByDay,
  type LedgerEntryRow,
  ledgerEntries,
} from '../src/features/points/ledger-model';

const t = ((key: string, values?: Record<string, unknown>) =>
  values === undefined ? key : `${key}(${JSON.stringify(values)})`) as unknown as TFunction;

const MADRID = 'Europe/Madrid';

function entry(partial: Partial<LedgerEntryRow> & { id: string }): LedgerEntryRow {
  return {
    delta: 10,
    reason: 'chore_log',
    createdAt: new Date('2026-09-20T10:00:00Z'),
    choreName: 'chore.wash-dishes',
    choreIconKey: 'dishes',
    ...partial,
  };
}

describe('ledgerEntries', () => {
  it('has nothing before the first page', () => {
    expect(ledgerEntries(undefined)).toEqual([]);
  });

  it('never counts one movement twice when pages overlap', () => {
    const rows = ledgerEntries({
      pages: [
        { entries: [entry({ id: 'a' }), entry({ id: 'b' })], nextCursor: 'b' },
        { entries: [entry({ id: 'b' }), entry({ id: 'c' })], nextCursor: null },
      ],
    });
    expect(rows.map((row) => row.id)).toEqual(['a', 'b', 'c']);
  });
});

describe('groupLedgerByDay', () => {
  it('groups by the household day and totals both directions', () => {
    const groups = groupLedgerByDay(
      [
        entry({ id: 'a', delta: 10 }),
        entry({ id: 'b', delta: -20, reason: 'pass_spent' }),
        entry({ id: 'c', delta: 5, createdAt: new Date('2026-09-19T08:00:00Z') }),
      ],
      MADRID,
    );

    expect(groups).toHaveLength(2);
    expect(groups[0]).toMatchObject({ day: '2026-09-20', earned: 10, spent: 20 });
    expect(groups[1]).toMatchObject({ day: '2026-09-19', earned: 5, spent: 0 });
  });

  it('uses the household zone, not the reader one', () => {
    const groups = groupLedgerByDay(
      [entry({ id: 'a', createdAt: new Date('2026-09-19T23:30:00Z') })],
      MADRID,
    );
    expect(groups[0]?.day).toBe('2026-09-20');
  });

  it('has nothing to group when there is nothing there', () => {
    expect(groupLedgerByDay([], MADRID)).toEqual([]);
  });
});

describe('ledgerReasonLabel', () => {
  it('names the chore when the entry still has one', () => {
    expect(ledgerReasonLabel(t, 'chore_log', 'Wash the dishes')).toBe(
      'points.reasonChoreLog({"chore":"Wash the dishes"})',
    );
  });

  it('falls back to a sentence without a name when the chore is gone', () => {
    expect(ledgerReasonLabel(t, 'chore_log', null)).toBe('points.reasonChoreLogPlain');
    expect(ledgerReasonLabel(t, 'pass_spent', null)).toBe('points.reasonPassSpentPlain');
    expect(ledgerReasonLabel(t, 'pass_bonus', null)).toBe('points.reasonPassBonusPlain');
    expect(ledgerReasonLabel(t, 'undo', null)).toBe('points.reasonUndoPlain');
  });
});

describe('ledgerDeltaLabel', () => {
  it('says which way the points went', () => {
    expect(ledgerDeltaLabel(t, 10)).toBe('points.earnedLabel({"count":10})');
    expect(ledgerDeltaLabel(t, -20)).toBe('points.spentLabel({"count":20})');
  });
});
