import { describe, expect, it } from 'vitest';
import { type Assignment, evaluatePass, parseLocalDate, resolveAssignee } from '../src/index.js';

const rotation: Assignment = { mode: 'rotate', memberIds: ['a', 'b', 'c'], period: 'occurrence' };
const chore = { points: 15, assignment: rotation };
const openTask = { status: 'open', assigneeId: 'b', passedFromId: null } as const;
const everyone = ['a', 'b', 'c'];

const evaluate = (overrides: Partial<Parameters<typeof evaluatePass>[0]> = {}) =>
  evaluatePass({
    task: openTask,
    chore,
    passerMemberId: 'b',
    passerBalance: 100,
    activeMemberIds: everyone,
    ...overrides,
  });

describe('evaluatePass', () => {
  it('passes the task to the next member in the rotation', () => {
    expect(evaluate()).toEqual({ ok: true, receiverId: 'c', cost: 30 });
  });

  it('wraps to the top of the rotation', () => {
    expect(evaluate({ task: { ...openTask, assigneeId: 'c' }, passerMemberId: 'c' })).toEqual({
      ok: true,
      receiverId: 'a',
      cost: 30,
    });
  });

  it('skips members who left the household', () => {
    expect(evaluate({ activeMemberIds: ['a', 'b'] })).toEqual({
      ok: true,
      receiverId: 'a',
      cost: 30,
    });
  });

  it('refuses a task that is no longer open', () => {
    expect(evaluate({ task: { ...openTask, status: 'done' } })).toEqual({
      ok: false,
      reason: 'task_not_open',
    });
  });

  it('refuses anyone but the current assignee', () => {
    expect(evaluate({ passerMemberId: 'a' })).toEqual({ ok: false, reason: 'not_assignee' });
    expect(evaluate({ task: { ...openTask, assigneeId: null }, passerMemberId: 'b' })).toEqual({
      ok: false,
      reason: 'not_assignee',
    });
  });

  it.each([{ mode: 'anyone' }, { mode: 'fixed', memberId: 'b' }] as Assignment[])(
    'refuses a chore that does not rotate (%j)',
    (assignment) => {
      expect(evaluate({ chore: { points: 15, assignment } })).toEqual({
        ok: false,
        reason: 'not_rotating',
      });
    },
  );

  it('refuses to pass the same task twice', () => {
    expect(evaluate({ task: { ...openTask, passedFromId: 'a' } })).toEqual({
      ok: false,
      reason: 'already_passed',
    });
  });

  it('refuses when the passer cannot afford twice the chore points', () => {
    expect(evaluate({ passerBalance: 29 })).toEqual({ ok: false, reason: 'insufficient_points' });
    expect(evaluate({ passerBalance: 30 })).toEqual({ ok: true, receiverId: 'c', cost: 30 });
  });

  it('refuses when the passer is the only active member left', () => {
    expect(evaluate({ activeMemberIds: ['b'] })).toEqual({ ok: false, reason: 'no_receiver' });
  });
});

describe('pass combined with rotation', () => {
  it('gives the receiver two turns in a row because the cursor is untouched', () => {
    const rotationCursor = 1;
    const dueOn = parseLocalDate('2024-05-06');
    const current = resolveAssignee({
      assignment: rotation,
      rotationCursor,
      rotationAnchor: dueOn,
      dueOn,
      activeMemberIds: everyone,
    });
    expect(current).toEqual({ assigneeId: 'b', nextCursor: 2 });

    const passed = evaluatePass({
      task: { status: 'open', assigneeId: current.assigneeId, passedFromId: null },
      chore,
      passerMemberId: 'b',
      passerBalance: 100,
      activeMemberIds: everyone,
    });
    expect(passed).toEqual({ ok: true, receiverId: 'c', cost: 30 });

    // The next task materializes from the cursor the pass deliberately left alone.
    const successor = resolveAssignee({
      assignment: rotation,
      rotationCursor: current.nextCursor,
      rotationAnchor: dueOn,
      dueOn: parseLocalDate('2024-05-13'),
      activeMemberIds: everyone,
    });
    expect(successor.assigneeId).toBe('c');
  });
});
