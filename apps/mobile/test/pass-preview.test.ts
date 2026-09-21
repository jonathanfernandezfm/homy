import type { Assignment } from '@homy/domain';
import { describe, expect, it } from 'vitest';
import {
  buildPassPreview,
  isPassOffered,
  type PassChoreShape,
  type PassTaskShape,
} from '../src/features/schedule/pass-preview';

const ME = 'member-ana';
const NEXT = 'member-luis';
const THIRD = 'member-mia';

const MEMBERS = [
  { memberId: ME, name: 'Ana' },
  { memberId: NEXT, name: 'Luis' },
  { memberId: THIRD, name: 'Mía' },
];

const ROTATE: Assignment = {
  mode: 'rotate',
  memberIds: [ME, NEXT, THIRD],
  period: 'occurrence',
};

function task(partial: Partial<PassTaskShape> = {}): PassTaskShape {
  return { status: 'open', assigneeId: ME, passedFromId: null, ...partial };
}

function chore(partial: Partial<PassChoreShape> = {}): PassChoreShape {
  return { points: 10, assignment: ROTATE, ...partial };
}

describe('isPassOffered', () => {
  it('offers it on your own open turn of a rotating chore', () => {
    expect(isPassOffered(task(), chore(), ME)).toBe(true);
  });

  it(`never offers it on somebody else's turn`, () => {
    expect(isPassOffered(task({ assigneeId: NEXT }), chore(), ME)).toBe(false);
  });

  it('never offers it on a chore that does not take turns', () => {
    expect(isPassOffered(task(), chore({ assignment: { mode: 'anyone' } }), ME)).toBe(false);
    expect(isPassOffered(task(), chore({ assignment: { mode: 'fixed', memberId: ME } }), ME)).toBe(
      false,
    );
  });

  it('keeps offering it on a turn already handed to you, so the refusal can be explained', () => {
    expect(isPassOffered(task({ passedFromId: NEXT }), chore(), ME)).toBe(true);
  });

  it('offers nothing before the reader is known', () => {
    expect(isPassOffered(task(), chore(), null)).toBe(false);
  });
});

describe('buildPassPreview', () => {
  it('costs twice the chore and names the next person in the rotation', () => {
    const preview = buildPassPreview({
      task: task(),
      chore: chore(),
      memberId: ME,
      balance: 50,
      members: MEMBERS,
    });
    expect(preview).toEqual({
      cost: 20,
      balanceAfter: 30,
      receiver: { memberId: NEXT, name: 'Luis' },
      rejection: null,
    });
  });

  it('refuses when the points are not there, and still says who it would go to', () => {
    const preview = buildPassPreview({
      task: task(),
      chore: chore(),
      memberId: ME,
      balance: 19,
      members: MEMBERS,
    });
    expect(preview.rejection).toBe('insufficient_points');
    expect(preview.cost).toBe(20);
    expect(preview.receiver?.name).toBe('Luis');
  });

  it('refuses when nobody else is left in the rotation', () => {
    const preview = buildPassPreview({
      task: task(),
      chore: chore({ assignment: { mode: 'rotate', memberIds: [ME], period: 'occurrence' } }),
      memberId: ME,
      balance: 100,
      members: [{ memberId: ME, name: 'Ana' }],
    });
    expect(preview.rejection).toBe('no_receiver');
    expect(preview.receiver).toBeNull();
  });

  it('refuses a turn that has already been passed once', () => {
    const preview = buildPassPreview({
      task: task({ passedFromId: NEXT }),
      chore: chore(),
      memberId: ME,
      balance: 100,
      members: MEMBERS,
    });
    expect(preview.rejection).toBe('already_passed');
  });

  it('skips a member of the rotation who has left the household', () => {
    const preview = buildPassPreview({
      task: task(),
      chore: chore(),
      memberId: ME,
      balance: 100,
      // Luis is gone; the turn carries on to Mía.
      members: [
        { memberId: ME, name: 'Ana' },
        { memberId: THIRD, name: 'Mía' },
      ],
    });
    expect(preview.rejection).toBeNull();
    expect(preview.receiver?.memberId).toBe(THIRD);
  });

  it('lets the balance go to exactly zero', () => {
    const preview = buildPassPreview({
      task: task(),
      chore: chore(),
      memberId: ME,
      balance: 20,
      members: MEMBERS,
    });
    expect(preview.rejection).toBeNull();
    expect(preview.balanceAfter).toBe(0);
  });
});
