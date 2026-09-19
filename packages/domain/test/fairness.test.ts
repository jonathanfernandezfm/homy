import { describe, expect, it } from 'vitest';
import { fairness } from '../src/index.js';

describe('fairness', () => {
  it('has nothing to say about an empty period', () => {
    expect(fairness([])).toEqual({ shares: [], balanceScore: null, label: null });
  });

  it('has nothing to say about a single member', () => {
    expect(fairness([{ memberId: 'a', effort: 40 }])).toEqual({
      shares: [{ memberId: 'a', effort: 40, share: 1 }],
      balanceScore: null,
      label: null,
    });
  });

  it('has nothing to say when nobody did anything', () => {
    expect(
      fairness([
        { memberId: 'a', effort: 0 },
        { memberId: 'b', effort: 0 },
      ]),
    ).toEqual({
      shares: [
        { memberId: 'a', effort: 0, share: 0 },
        { memberId: 'b', effort: 0, share: 0 },
      ],
      balanceScore: null,
      label: null,
    });
  });

  it('scores a perfectly even household at 100', () => {
    const result = fairness([
      { memberId: 'a', effort: 50 },
      { memberId: 'b', effort: 50 },
    ]);
    expect(result.balanceScore).toBe(100);
    expect(result.label).toBe('in_harmony');
    expect(result.shares.map((entry) => entry.share)).toEqual([0.5, 0.5]);
  });

  it('scores a household where one member does everything at 0', () => {
    expect(
      fairness([
        { memberId: 'a', effort: 90 },
        { memberId: 'b', effort: 0 },
      ]).balanceScore,
    ).toBe(0);
    expect(
      fairness([
        { memberId: 'a', effort: 90 },
        { memberId: 'b', effort: 0 },
        { memberId: 'c', effort: 0 },
      ]).balanceScore,
    ).toBe(0);
  });

  it('counts members with zero effort toward the fair share', () => {
    const result = fairness([
      { memberId: 'a', effort: 10 },
      { memberId: 'b', effort: 10 },
      { memberId: 'c', effort: 0 },
    ]);
    expect(result.balanceScore).toBe(50);
    expect(result.label).toBe('out_of_balance');
  });

  it.each([
    [115, 85, 85, 'in_harmony'],
    [60, 40, 80, 'slightly_tilted'],
    [675, 325, 65, 'slightly_tilted'],
    [68, 32, 64, 'out_of_balance'],
  ] as const)('labels %i/%i as %i (%s)', (first, second, score, label) => {
    const result = fairness([
      { memberId: 'a', effort: first },
      { memberId: 'b', effort: second },
    ]);
    expect(result.balanceScore).toBe(score);
    expect(result.label).toBe(label);
  });

  it('normalizes a -0 balance score to a plain 0', () => {
    const result = fairness([
      { memberId: 'a', effort: 1 },
      { memberId: 'b', effort: 0 },
      { memberId: 'c', effort: 0 },
      { memberId: 'd', effort: 0 },
      { memberId: 'e', effort: 0 },
      { memberId: 'f', effort: 0 },
    ]);
    expect(Object.is(result.balanceScore, 0)).toBe(true);
  });

  it('treats a negative effort as zero instead of dragging the score below 0', () => {
    const result = fairness([
      { memberId: 'a', effort: -10 },
      { memberId: 'b', effort: 20 },
    ]);
    expect(result.balanceScore).not.toBeNull();
    expect(result.balanceScore).toBeGreaterThanOrEqual(0);
    expect(result.balanceScore).toBeLessThanOrEqual(100);
  });

  it('has nothing to say when the total is not finite', () => {
    const result = fairness([
      { memberId: 'a', effort: Number.NaN },
      { memberId: 'b', effort: 5 },
    ]);
    expect(result.balanceScore).toBeNull();
    expect(result.label).toBeNull();
  });

  it('keeps shares in the order they were given and sums them to one', () => {
    const result = fairness([
      { memberId: 'c', effort: 30 },
      { memberId: 'a', effort: 10 },
      { memberId: 'b', effort: 20 },
    ]);
    expect(result.shares.map((entry) => entry.memberId)).toEqual(['c', 'a', 'b']);
    expect(result.shares.reduce((total, entry) => total + entry.share, 0)).toBeCloseTo(1, 10);
  });
});
