import { describe, expect, it } from 'vitest';
import { currentStreak, shouldNudge } from '../src/index.js';

const by = (...memberIds: string[]) => memberIds.map((memberId) => ({ memberId }));

describe('currentStreak', () => {
  it('is null without logs', () => {
    expect(currentStreak([])).toBeNull();
  });

  it('counts a single log', () => {
    expect(currentStreak(by('a'))).toEqual({ memberId: 'a', length: 1 });
  });

  it('counts the newest run of consecutive logs by the same member', () => {
    expect(currentStreak(by('a', 'a', 'a', 'b', 'a'))).toEqual({ memberId: 'a', length: 3 });
  });

  it('breaks the streak as soon as somebody else logs', () => {
    expect(currentStreak(by('b', 'a', 'a', 'a'))).toEqual({ memberId: 'b', length: 1 });
  });

  it('counts a run that spans every log', () => {
    expect(currentStreak(by('a', 'a'))).toEqual({ memberId: 'a', length: 2 });
  });
});

describe('shouldNudge', () => {
  it('fires at the threshold and at every multiple of it', () => {
    expect(shouldNudge({ streakLength: 3, threshold: 3, memberCount: 2 })).toBe(true);
    expect(shouldNudge({ streakLength: 6, threshold: 3, memberCount: 2 })).toBe(true);
    expect(shouldNudge({ streakLength: 9, threshold: 3, memberCount: 4 })).toBe(true);
  });

  it('stays quiet between multiples and below the threshold', () => {
    expect(shouldNudge({ streakLength: 2, threshold: 3, memberCount: 2 })).toBe(false);
    expect(shouldNudge({ streakLength: 4, threshold: 3, memberCount: 2 })).toBe(false);
    expect(shouldNudge({ streakLength: 5, threshold: 3, memberCount: 2 })).toBe(false);
  });

  it('stays quiet in a one-person household', () => {
    expect(shouldNudge({ streakLength: 3, threshold: 3, memberCount: 1 })).toBe(false);
  });

  it('stays quiet when the threshold is not a positive count', () => {
    expect(shouldNudge({ streakLength: 3, threshold: 0, memberCount: 2 })).toBe(false);
    expect(shouldNudge({ streakLength: 0, threshold: 3, memberCount: 2 })).toBe(false);
  });
});
