import { describe, expect, it } from 'vitest';
import { type LocalDate, parseLocalDate, planTask } from '../src/index.js';

const date = (value: string): LocalDate => parseLocalDate(value);

const TODAY = date('2026-09-23');
const active = { archivedAt: null };
const retired = { archivedAt: new Date('2026-09-20T10:00:00.000Z') };
const everyone = ['a', 'b', 'c'];

const plan = (overrides: Partial<Parameters<typeof planTask>[0]> = {}) =>
  planTask({
    chore: active,
    openTask: { dueOn: date('2026-09-26'), scheduledDueOn: null, assigneeId: 'a' },
    today: TODAY,
    assigneeId: 'b',
    activeMemberIds: everyone,
    ...overrides,
  });

describe('planTask', () => {
  it('moves a task due later into today and remembers the slot it came from', () => {
    expect(plan()).toEqual({
      ok: true,
      action: 'move',
      dueOn: TODAY,
      scheduledDueOn: date('2026-09-26'),
      assigneeId: 'b',
    });
  });

  it('keeps the first slot when a task that was already moved is moved again', () => {
    expect(
      plan({
        openTask: {
          dueOn: date('2026-09-25'),
          scheduledDueOn: date('2026-09-26'),
          assigneeId: 'a',
        },
      }),
    ).toEqual({
      ok: true,
      action: 'move',
      dueOn: TODAY,
      scheduledDueOn: date('2026-09-26'),
      assigneeId: 'b',
    });
  });

  it.each(['2026-09-23', '2026-09-20'])(
    'only reassigns a task already due by today (%s)',
    (dueOn) => {
      expect(
        plan({ openTask: { dueOn: date(dueOn), scheduledDueOn: null, assigneeId: 'a' } }),
      ).toEqual({ ok: true, action: 'reassign', assigneeId: 'b' });
    },
  );

  it('reassigns a task to the member who already has it without moving it', () => {
    expect(
      plan({
        openTask: { dueOn: TODAY, scheduledDueOn: null, assigneeId: 'b' },
      }),
    ).toEqual({ ok: true, action: 'reassign', assigneeId: 'b' });
  });

  // A chore that does not repeat never has an open task to move. A repeating
  // one only lacks one after a crash; creating it here is what the scheduler's
  // safety net would do anyway, just due today.
  it('creates a task due today for a chore without an open task', () => {
    expect(plan({ openTask: null })).toEqual({
      ok: true,
      action: 'create',
      dueOn: TODAY,
      assigneeId: 'b',
    });
  });

  it('refuses a chore that was retired', () => {
    expect(plan({ chore: retired })).toEqual({ ok: false, reason: 'chore_archived' });
    expect(plan({ chore: retired, openTask: null })).toEqual({
      ok: false,
      reason: 'chore_archived',
    });
  });

  it('refuses an assignee who is not an active member', () => {
    expect(plan({ assigneeId: 'z' })).toEqual({ ok: false, reason: 'assignee_not_active' });
    expect(plan({ activeMemberIds: ['a', 'c'] })).toEqual({
      ok: false,
      reason: 'assignee_not_active',
    });
  });
});
