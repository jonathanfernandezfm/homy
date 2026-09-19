import { describe, expect, it } from 'vitest';
import { balanceOf, EFFORT_POINTS, passBonus, passCost, pointsForEffort } from '../src/index.js';

describe('effort to points', () => {
  it('uses the spec table', () => {
    expect(EFFORT_POINTS).toEqual({ 1: 5, 2: 10, 3: 15, 4: 20, 5: 30 });
  });

  it.each([
    [1, 5],
    [2, 10],
    [3, 15],
    [4, 20],
    [5, 30],
  ] as const)('maps effort %i to %i points', (effort, points) => {
    expect(pointsForEffort(effort)).toBe(points);
  });

  it('rejects an effort outside 1..5', () => {
    expect(() => pointsForEffort(0 as 1)).toThrow(RangeError);
    expect(() => pointsForEffort(6 as 1)).toThrow(RangeError);
  });
});

describe('pass economics', () => {
  it('charges twice the chore points and pays the chore points as a bonus', () => {
    expect(passCost(15)).toBe(30);
    expect(passBonus(15)).toBe(15);
  });

  it('keeps the cheapest chore passable', () => {
    expect(passCost(1)).toBe(2);
    expect(passBonus(1)).toBe(1);
  });
});

describe('balanceOf', () => {
  it('is zero with no entries', () => {
    expect(balanceOf([])).toBe(0);
  });

  it('sums the ledger deltas, including compensations', () => {
    expect(
      balanceOf([{ delta: 15 }, { delta: 10 }, { delta: -30 }, { delta: -10 }, { delta: 15 }]),
    ).toBe(0);
  });

  it('can go negative when passes outrun logging', () => {
    expect(balanceOf([{ delta: 5 }, { delta: -30 }])).toBe(-25);
  });
});
