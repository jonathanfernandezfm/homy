import { parseLocalDate } from '@hofy/domain';
import { describe, expect, it } from 'vitest';
import { assignChartColors, chartColorFor } from '../src/features/stats/chart-colors';
import {
  choreSplit,
  orderedMembers,
  type StatsMemberShape,
  seriesMaxTotal,
  seriesPeak,
  seriesStacks,
  shareInputs,
  shareOf,
  sharePercent,
  streakRows,
} from '../src/features/stats/stats-model';
import {
  DEFAULT_STATS_PERIOD,
  periodLabelKey,
  periodRange,
  STATS_PERIODS,
} from '../src/features/stats/stats-period';

function member(partial: Partial<StatsMemberShape> & { memberId: string }): StatsMemberShape {
  return {
    name: partial.memberId,
    active: true,
    logCount: 0,
    points: 0,
    passCredits: { count: 0, effort: 0 },
    effort: 0,
    ...partial,
  };
}

const ANA = member({ memberId: 'ana', name: 'Ana', logCount: 6, points: 60, effort: 60 });
const LUIS = member({ memberId: 'luis', name: 'Luis', logCount: 2, points: 20, effort: 20 });
const MIA = member({ memberId: 'mia', name: 'Mía', logCount: 0, points: 0, effort: 0 });

describe('periodRange', () => {
  it('counts today as one of the days', () => {
    const range = periodRange('7d', parseLocalDate('2026-09-20'));
    expect(range).toEqual({ from: '2026-09-14', to: '2026-09-20' });
  });

  it('stays inside the 366 days the API will answer for', () => {
    const today = parseLocalDate('2026-09-20');
    for (const period of STATS_PERIODS) {
      const range = periodRange(period, today);
      expect(range.from <= range.to).toBe(true);
    }
    expect(periodRange('365d', today).from).toBe('2025-09-21');
  });

  it('names a copy key for every chip, including the default', () => {
    for (const period of STATS_PERIODS) {
      expect(periodLabelKey(period).startsWith('stats.period')).toBe(true);
    }
    expect(STATS_PERIODS).toContain(DEFAULT_STATS_PERIOD);
  });
});

describe('orderedMembers', () => {
  it('puts whoever carried most first', () => {
    expect(orderedMembers([LUIS, ANA, MIA]).map((entry) => entry.memberId)).toEqual([
      'ana',
      'luis',
      'mia',
    ]);
  });

  it('sinks people who have left below everybody still here', () => {
    const gone = member({ memberId: 'gone', name: 'Gone', effort: 500, active: false });
    expect(orderedMembers([gone, MIA]).map((entry) => entry.memberId)).toEqual(['mia', 'gone']);
  });

  it('orders a tie the same way every time', () => {
    const one = member({ memberId: 'b', name: 'Same', effort: 10 });
    const two = member({ memberId: 'a', name: 'Same', effort: 10 });
    expect(orderedMembers([one, two]).map((entry) => entry.memberId)).toEqual(['a', 'b']);
    expect(orderedMembers([two, one]).map((entry) => entry.memberId)).toEqual(['a', 'b']);
  });
});

describe('seriesStacks', () => {
  const series = [
    { bucketStart: '2026-09-19', byMember: [{ memberId: 'luis', count: 1, points: 10 }] },
    {
      bucketStart: '2026-09-20',
      byMember: [
        { memberId: 'ana', count: 3, points: 30 },
        { memberId: 'luis', count: 1, points: 10 },
      ],
    },
  ];

  it('gives every column the same member order, busy or not', () => {
    const stacks = seriesStacks(series, [ANA, LUIS]);
    expect(stacks[0]?.parts.map((part) => part.key)).toEqual(['ana', 'luis']);
    expect(stacks[1]?.parts.map((part) => part.key)).toEqual(['ana', 'luis']);
    expect(stacks[0]?.parts[0]?.value).toBe(0);
  });

  it('keeps the bucket its own date as a key', () => {
    expect(seriesStacks(series, [ANA]).map((stack) => stack.key)).toEqual([
      '2026-09-19',
      '2026-09-20',
    ]);
  });

  it('finds the tallest column and the busiest day', () => {
    expect(seriesMaxTotal(series)).toBe(4);
    expect(seriesPeak(series)).toEqual({ bucketStart: '2026-09-20', total: 4 });
  });

  it('has no peak in a period where nothing happened', () => {
    expect(seriesPeak([{ bucketStart: '2026-09-20', byMember: [] }])).toBeNull();
    expect(seriesMaxTotal([])).toBe(0);
  });

  it('keeps the earlier of two equally busy days', () => {
    const flat = [
      { bucketStart: '2026-09-19', byMember: [{ memberId: 'ana', count: 2, points: 20 }] },
      { bucketStart: '2026-09-20', byMember: [{ memberId: 'ana', count: 2, points: 20 }] },
    ];
    expect(seriesPeak(flat)?.bucketStart).toBe('2026-09-19');
  });
});

describe('shares', () => {
  it('leaves people who have left out of the donut', () => {
    const gone = member({ memberId: 'gone', effort: 40, active: false });
    expect(shareInputs([ANA, gone]).map((entry) => entry.key)).toEqual(['ana']);
  });

  it('reads a share out of the API answer and rounds it for copy', () => {
    const shares = [
      { memberId: 'ana', effort: 60, share: 0.75 },
      { memberId: 'luis', effort: 20, share: 0.25 },
    ];
    expect(sharePercent(shareOf(shares, 'ana'))).toBe(75);
    expect(sharePercent(shareOf(shares, 'nobody'))).toBe(0);
  });
});

describe('choreSplit', () => {
  it('gives everybody a place in the bar, in the screen order', () => {
    const split = choreSplit(
      {
        choreId: 'chore-1',
        name: 'chore.wash-dishes',
        iconKey: 'dishes',
        total: 4,
        byMember: [{ memberId: 'luis', count: 4, points: 40 }],
      },
      [ANA, LUIS],
    );
    expect(split).toEqual([
      { memberId: 'ana', count: 0 },
      { memberId: 'luis', count: 4 },
    ]);
  });
});

describe('streakRows', () => {
  const chores = [
    {
      choreId: 'chore-1',
      name: 'chore.feed-pets',
      iconKey: 'pet-bowl',
      total: 5,
      byMember: [{ memberId: 'ana', count: 5, points: 25 }],
    },
  ];

  it('fills in the chore and the person', () => {
    const rows = streakRows([{ choreId: 'chore-1', memberId: 'ana', length: 5 }], chores, [ANA]);
    expect(rows[0]).toEqual({
      choreId: 'chore-1',
      memberId: 'ana',
      length: 5,
      choreName: 'chore.feed-pets',
      choreIconKey: 'pet-bowl',
      memberName: 'Ana',
    });
  });

  it('keeps a run whose chore had nothing logged inside the period', () => {
    // Streaks are read across the whole history, `byChore` only over the period.
    const rows = streakRows([{ choreId: 'elsewhere', memberId: 'ana', length: 3 }], chores, [ANA]);
    expect(rows[0]?.length).toBe(3);
    expect(rows[0]?.choreName).toBeNull();
    expect(rows[0]?.memberName).toBe('Ana');
  });
});

describe('assignChartColors', () => {
  it('gives everybody in a household of six a colour of their own', () => {
    const ids = ['a', 'b', 'c', 'd', 'e', 'f'];
    const colors = assignChartColors(ids);
    expect(new Set(ids.map((id) => colors[id])).size).toBe(6);
  });

  it('is stable: adding somebody never repaints the people already there', () => {
    const first = assignChartColors(['a', 'b', 'c']);
    const second = assignChartColors(['a', 'b', 'c', 'd']);
    for (const id of ['a', 'b', 'c']) expect(second[id]).toBe(first[id]);
  });

  it('gives an unknown member a colour rather than nothing', () => {
    expect(chartColorFor(assignChartColors(['a']), 'stranger')).toMatch(/^#[0-9A-F]{6}$/i);
  });

  it('still answers for a seventh member, where the palette has to repeat', () => {
    const ids = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];
    const colors = assignChartColors(ids);
    for (const id of ids) expect(colors[id]).toMatch(/^#[0-9A-F]{6}$/i);
  });
});
