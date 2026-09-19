import { describe, expect, it } from 'vitest';
import {
  assignmentSchema,
  type LocalDate,
  nextInRotation,
  parseLocalDate,
  resolveAssignee,
  rewindRotationCursor,
} from '../src/index.js';

const date = (value: string) => parseLocalDate(value);
const trio = ['a', 'b', 'c'];

const resolve = (options: {
  assignment: Parameters<typeof resolveAssignee>[0]['assignment'];
  rotationCursor?: number;
  rotationAnchor?: LocalDate;
  dueOn?: LocalDate;
  activeMemberIds: readonly string[];
}) =>
  resolveAssignee({
    assignment: options.assignment,
    rotationCursor: options.rotationCursor ?? 0,
    rotationAnchor: options.rotationAnchor ?? date('2024-05-06'),
    dueOn: options.dueOn ?? date('2024-05-06'),
    activeMemberIds: options.activeMemberIds,
  });

describe('assignmentSchema', () => {
  it.each([
    { mode: 'anyone' },
    { mode: 'fixed', memberId: 'a' },
    { mode: 'rotate', memberIds: ['a', 'b'], period: 'occurrence' },
    { mode: 'rotate', memberIds: ['a'], period: 'week' },
    { mode: 'rotate', memberIds: ['a', 'b'], period: 'month' },
  ])('accepts %j', (value) => {
    expect(assignmentSchema.parse(value)).toEqual(value);
  });

  it.each([
    { mode: 'anybody' },
    { mode: 'fixed' },
    { mode: 'fixed', memberId: '' },
    { mode: 'rotate', memberIds: [], period: 'week' },
    { mode: 'rotate', memberIds: ['a'], period: 'year' },
    { mode: 'rotate', memberIds: ['a'] },
  ])('rejects %j', (value) => {
    expect(assignmentSchema.safeParse(value).success).toBe(false);
  });
});

describe('resolveAssignee', () => {
  it('leaves an "anyone" chore unassigned and never touches the cursor', () => {
    expect(
      resolve({ assignment: { mode: 'anyone' }, rotationCursor: 4, activeMemberIds: trio }),
    ).toEqual({ assigneeId: null, nextCursor: 4 });
  });

  it('assigns a fixed member while they are still active', () => {
    expect(
      resolve({ assignment: { mode: 'fixed', memberId: 'b' }, activeMemberIds: trio }),
    ).toEqual({
      assigneeId: 'b',
      nextCursor: 0,
    });
  });

  it('falls back to anyone when the fixed member has left', () => {
    expect(
      resolve({ assignment: { mode: 'fixed', memberId: 'b' }, activeMemberIds: ['a', 'c'] }),
    ).toEqual({ assigneeId: null, nextCursor: 0 });
  });

  it('walks the rotation by cursor for per-occurrence chores', () => {
    const assignment = { mode: 'rotate', memberIds: trio, period: 'occurrence' } as const;
    expect(resolve({ assignment, rotationCursor: 0, activeMemberIds: trio })).toEqual({
      assigneeId: 'a',
      nextCursor: 1,
    });
    expect(resolve({ assignment, rotationCursor: 1, activeMemberIds: trio })).toEqual({
      assigneeId: 'b',
      nextCursor: 2,
    });
  });

  it('wraps the cursor at the end of the rotation', () => {
    expect(
      resolve({
        assignment: { mode: 'rotate', memberIds: trio, period: 'occurrence' },
        rotationCursor: 2,
        activeMemberIds: trio,
      }),
    ).toEqual({ assigneeId: 'c', nextCursor: 0 });
  });

  it('skips members who left the household', () => {
    expect(
      resolve({
        assignment: { mode: 'rotate', memberIds: trio, period: 'occurrence' },
        rotationCursor: 1,
        activeMemberIds: ['a', 'c'],
      }),
    ).toEqual({ assigneeId: 'c', nextCursor: 2 });
  });

  it('falls back to anyone when every rotation member has left', () => {
    expect(
      resolve({
        assignment: { mode: 'rotate', memberIds: trio, period: 'occurrence' },
        rotationCursor: 1,
        activeMemberIds: ['zz'],
      }),
    ).toEqual({ assigneeId: null, nextCursor: 2 });
  });

  it('derives the weekly turn from ISO weeks since the anchor', () => {
    const assignment = { mode: 'rotate', memberIds: trio, period: 'week' } as const;
    const anchor = date('2024-05-06');
    expect(
      resolve({
        assignment,
        rotationAnchor: anchor,
        dueOn: date('2024-05-12'),
        activeMemberIds: trio,
      }).assigneeId,
    ).toBe('a');
    expect(
      resolve({
        assignment,
        rotationAnchor: anchor,
        dueOn: date('2024-05-13'),
        activeMemberIds: trio,
      }).assigneeId,
    ).toBe('b');
    expect(
      resolve({
        assignment,
        rotationAnchor: anchor,
        dueOn: date('2024-05-27'),
        activeMemberIds: trio,
      }).assigneeId,
    ).toBe('a');
  });

  it('handles a due date before the anchor without going out of bounds', () => {
    expect(
      resolve({
        assignment: { mode: 'rotate', memberIds: trio, period: 'week' },
        rotationAnchor: date('2024-05-13'),
        dueOn: date('2024-05-06'),
        activeMemberIds: trio,
      }).assigneeId,
    ).toBe('c');
  });

  it('derives the monthly turn from calendar months since the anchor', () => {
    const assignment = { mode: 'rotate', memberIds: trio, period: 'month' } as const;
    const anchor = date('2024-01-15');
    expect(
      resolve({
        assignment,
        rotationAnchor: anchor,
        dueOn: date('2024-01-31'),
        activeMemberIds: trio,
      }).assigneeId,
    ).toBe('a');
    expect(
      resolve({
        assignment,
        rotationAnchor: anchor,
        dueOn: date('2024-03-01'),
        activeMemberIds: trio,
      }).assigneeId,
    ).toBe('c');
    expect(
      resolve({
        assignment,
        rotationAnchor: anchor,
        dueOn: date('2025-01-01'),
        activeMemberIds: trio,
      }).assigneeId,
    ).toBe('a');
  });

  it('never advances the cursor for week or month periods', () => {
    for (const period of ['week', 'month'] as const) {
      expect(
        resolve({
          assignment: { mode: 'rotate', memberIds: trio, period },
          rotationCursor: 7,
          activeMemberIds: trio,
        }).nextCursor,
      ).toBe(7);
    }
  });
});

describe('nextInRotation', () => {
  it('returns the following member in list order', () => {
    expect(nextInRotation(trio, 'a', trio)).toBe('b');
  });

  it('wraps around the end of the list', () => {
    expect(nextInRotation(trio, 'c', trio)).toBe('a');
  });

  it('skips members who left', () => {
    expect(nextInRotation(trio, 'a', ['a', 'c'])).toBe('c');
  });

  it('returns null when nobody else is active', () => {
    expect(nextInRotation(trio, 'a', ['a'])).toBeNull();
    expect(nextInRotation(['a'], 'a', ['a'])).toBeNull();
  });

  it('returns the first active member when the reference is not in the rotation', () => {
    expect(nextInRotation(trio, 'zz', ['b', 'c'])).toBe('b');
  });
});

describe('rewindRotationCursor', () => {
  const rotation = { mode: 'rotate', memberIds: trio, period: 'occurrence' } as const;

  it('gives back the turn a withdrawn task had consumed', () => {
    expect(rewindRotationCursor(rotation, 1)).toBe(0);
    expect(rewindRotationCursor(rotation, 2)).toBe(1);
  });

  it('wraps backwards past the start of the rotation', () => {
    expect(rewindRotationCursor(rotation, 0)).toBe(2);
  });

  it('leaves calendar rotations alone, because they never consumed a turn', () => {
    expect(rewindRotationCursor({ ...rotation, period: 'week' }, 1)).toBe(1);
    expect(rewindRotationCursor({ ...rotation, period: 'month' }, 1)).toBe(1);
  });

  it('leaves chores nobody takes turns at alone', () => {
    expect(rewindRotationCursor({ mode: 'anyone' }, 3)).toBe(3);
    expect(rewindRotationCursor({ mode: 'fixed', memberId: 'a' }, 3)).toBe(3);
  });

  it('undoes exactly what resolveAssignee advanced', () => {
    const resolved = resolve({ assignment: rotation, rotationCursor: 2, activeMemberIds: trio });
    expect(rewindRotationCursor(rotation, resolved.nextCursor)).toBe(2);
  });
});
