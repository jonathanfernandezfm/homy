import type { Assignment, Recurrence } from '@hofy/domain';
import { choreInputSchema } from '@hofy/domain';
import { describe, expect, it } from 'vitest';
import {
  type ChoreForm,
  choreFormOf,
  choreFormProblems,
  clampEveryDays,
  effortForPoints,
  emptyChoreForm,
  hasChoreFormProblem,
  MAX_CHORE_NAME_LENGTH,
  MAX_EVERY_DAYS,
  toChoreInput,
  toggleRotationMember,
  toggleWeekday,
  withActiveMembers,
} from '../src/features/chores/chore-form';

const ANA = 'member-ana';
const LUIS = 'member-luis';
const MIA = 'member-mia';
const ORDER = [ANA, LUIS, MIA];

function form(patch: Partial<ChoreForm> = {}): ChoreForm {
  return { ...emptyChoreForm(), name: 'Water the plants', ...patch };
}

describe('emptyChoreForm', () => {
  it('opens on a one-off chore anyone can do', () => {
    const blank = emptyChoreForm();

    expect(blank.repeat).toBe('never');
    expect(blank.assignmentMode).toBe('anyone');
    expect(blank.reminderTime).toBeNull();
  });

  it('defaults to effort 2, which is ten points', () => {
    expect(emptyChoreForm().points).toBe(10);
    expect(effortForPoints(emptyChoreForm().points)).toBe(2);
  });
});

describe('choreFormOf', () => {
  it('reads an existing chore back into every field', () => {
    const recurrence: Recurrence = { kind: 'weekly', weekdays: [1, 4] };
    const assignment: Assignment = {
      mode: 'rotate',
      memberIds: [ANA, LUIS],
      period: 'week',
    };

    const loaded = choreFormOf({
      name: 'Mop the floors',
      iconKey: 'mop',
      area: 'cleaning',
      points: 20,
      recurrence,
      assignment,
      reminderTime: '09:30',
    });

    expect(loaded).toMatchObject({
      name: 'Mop the floors',
      iconKey: 'mop',
      points: 20,
      repeat: 'weekly',
      weekdays: [1, 4],
      assignmentMode: 'rotate',
      rotationMemberIds: [ANA, LUIS],
      rotationPeriod: 'week',
      reminderTime: '09:30',
    });
  });

  it('takes the display name, so a catalog chore never reaches the field as a key', () => {
    const loaded = choreFormOf(
      {
        name: 'chore.wash-dishes',
        iconKey: 'dishes',
        area: 'kitchen',
        points: 10,
        recurrence: null,
        assignment: { mode: 'anyone' },
        reminderTime: null,
      },
      'Wash the dishes',
    );

    expect(loaded.name).toBe('Wash the dishes');
  });

  it('leaves the branches the chore does not use on their defaults', () => {
    const loaded = choreFormOf({
      name: 'Big shop',
      iconKey: 'groceries',
      area: 'errands',
      points: 20,
      recurrence: { kind: 'interval', everyDays: 3 },
      assignment: { mode: 'fixed', memberId: ANA },
      reminderTime: null,
    });

    expect(loaded.everyDays).toBe(3);
    // Untouched branches keep something sensible to switch to.
    expect(loaded.weekdays).toEqual([1]);
    expect(loaded.dayOfMonth).toBe(1);
    expect(loaded.rotationMemberIds).toEqual([]);
  });
});

describe('toChoreInput', () => {
  it('produces something the API schema accepts', () => {
    const input = toChoreInput(
      form({
        repeat: 'interval',
        everyDays: 3,
        assignmentMode: 'rotate',
        rotationMemberIds: [ANA, LUIS],
        rotationPeriod: 'occurrence',
        reminderTime: '08:00',
      }),
    );

    expect(choreInputSchema.safeParse(input).success).toBe(true);
    expect(input.recurrence).toEqual({ kind: 'interval', everyDays: 3 });
    expect(input.assignment).toEqual({
      mode: 'rotate',
      memberIds: [ANA, LUIS],
      period: 'occurrence',
    });
  });

  it('trims the name and drops the recurrence when the chore only happens once', () => {
    const input = toChoreInput(form({ name: '  Sweep  ', repeat: 'never' }));

    expect(input.name).toBe('Sweep');
    expect(input.recurrence).toBeNull();
  });

  it('sorts weekdays, because the domain compares them in order', () => {
    const input = toChoreInput(form({ repeat: 'weekly', weekdays: [5, 1, 3] }));

    expect(input.recurrence).toEqual({ kind: 'weekly', weekdays: [1, 3, 5] });
  });

  it('carries "the last day of the month" through untouched', () => {
    const input = toChoreInput(form({ repeat: 'monthly', dayOfMonth: 'last' }));

    expect(input.recurrence).toEqual({ kind: 'monthly', dayOfMonth: 'last' });
  });

  it('falls back to "anyone" rather than emitting a rotation of nobody', () => {
    const input = toChoreInput(form({ assignmentMode: 'rotate', rotationMemberIds: [] }));

    expect(input.assignment).toEqual({ mode: 'anyone' });
    expect(choreInputSchema.safeParse(input).success).toBe(true);
  });
});

describe('choreFormProblems', () => {
  it('passes a filled-in form', () => {
    expect(hasChoreFormProblem(choreFormProblems(form()))).toBe(false);
  });

  it('asks for a name, and for a shorter one', () => {
    expect(choreFormProblems(form({ name: '   ' })).name).toBe('nameRequired');
    expect(choreFormProblems(form({ name: 'x'.repeat(MAX_CHORE_NAME_LENGTH + 1) })).name).toBe(
      'nameTooLong',
    );
  });

  it('asks for at least one weekday', () => {
    expect(choreFormProblems(form({ repeat: 'weekly', weekdays: [] })).repeat).toBe(
      'weekdaysRequired',
    );
  });

  it('asks who, when the chore belongs to one person', () => {
    expect(
      choreFormProblems(form({ assignmentMode: 'fixed', fixedMemberId: null })).assignment,
    ).toBe('personRequired');
  });

  it('refuses a rotation of one — that is just one person', () => {
    expect(
      choreFormProblems(form({ assignmentMode: 'rotate', rotationMemberIds: [ANA] })).assignment,
    ).toBe('rotationTooSmall');
    expect(
      choreFormProblems(form({ assignmentMode: 'rotate', rotationMemberIds: [ANA, LUIS] }))
        .assignment,
    ).toBeNull();
  });

  it('refuses a reminder time that is not a time', () => {
    expect(choreFormProblems(form({ reminderTime: '9:00' })).reminder).toBe('reminderInvalid');
    expect(choreFormProblems(form({ reminderTime: '09:00' })).reminder).toBeNull();
  });
});

describe('toggleWeekday', () => {
  it('adds in Monday-first order whatever order they are tapped in', () => {
    expect(toggleWeekday(toggleWeekday([], 6), 2)).toEqual([2, 6]);
  });

  it('removes one that is already there', () => {
    expect(toggleWeekday([1, 3, 5], 3)).toEqual([1, 5]);
  });
});

describe('toggleRotationMember', () => {
  it('keeps the household order, not the tap order', () => {
    const picked = toggleRotationMember(toggleRotationMember([], MIA, ORDER), ANA, ORDER);

    expect(picked).toEqual([ANA, MIA]);
  });

  it('drops somebody who was already in', () => {
    expect(toggleRotationMember([ANA, LUIS], ANA, ORDER)).toEqual([LUIS]);
  });
});

describe('clampEveryDays', () => {
  it('stays inside the interval range the domain accepts', () => {
    expect(clampEveryDays(0)).toBe(1);
    expect(clampEveryDays(MAX_EVERY_DAYS + 40)).toBe(MAX_EVERY_DAYS);
    expect(clampEveryDays(Number.NaN)).toBe(1);
    expect(clampEveryDays(2.6)).toBe(3);
  });
});

describe('withActiveMembers', () => {
  it('drops a person who left while the editor was open', () => {
    const open = form({ assignmentMode: 'rotate', rotationMemberIds: [ANA, LUIS] });

    expect(withActiveMembers(open, [ANA, MIA]).rotationMemberIds).toEqual([ANA]);
  });

  it('clears a fixed assignee who left', () => {
    const open = form({ assignmentMode: 'fixed', fixedMemberId: LUIS });

    expect(withActiveMembers(open, [ANA]).fixedMemberId).toBeNull();
  });

  it('returns the very same form when nobody left', () => {
    const open = form({ assignmentMode: 'rotate', rotationMemberIds: [ANA, LUIS] });

    expect(withActiveMembers(open, ORDER)).toBe(open);
  });
});
