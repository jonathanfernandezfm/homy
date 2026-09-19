import { describe, expect, it } from 'vitest';
import { firstDueOn, nextDueOn, parseLocalDate, recurrenceSchema } from '../src/index.js';

const date = (value: string) => parseLocalDate(value);

describe('recurrenceSchema', () => {
  it.each([
    { kind: 'interval', everyDays: 1 },
    { kind: 'interval', everyDays: 365 },
    { kind: 'weekly', weekdays: [1, 7] },
    { kind: 'monthly', dayOfMonth: 31 },
    { kind: 'monthly', dayOfMonth: 'last' },
  ])('accepts %j', (value) => {
    expect(recurrenceSchema.parse(value)).toEqual(value);
  });

  it.each([
    { kind: 'interval', everyDays: 0 },
    { kind: 'interval', everyDays: 366 },
    { kind: 'interval', everyDays: 1.5 },
    { kind: 'weekly', weekdays: [] },
    { kind: 'weekly', weekdays: [0] },
    { kind: 'weekly', weekdays: [8] },
    { kind: 'monthly', dayOfMonth: 0 },
    { kind: 'monthly', dayOfMonth: 32 },
    { kind: 'monthly', dayOfMonth: 'first' },
    { kind: 'daily' },
  ])('rejects %j', (value) => {
    expect(recurrenceSchema.safeParse(value).success).toBe(false);
  });

  it('sorts and de-duplicates weekdays', () => {
    expect(recurrenceSchema.parse({ kind: 'weekly', weekdays: [7, 1, 7] })).toEqual({
      kind: 'weekly',
      weekdays: [1, 7],
    });
  });
});

describe('firstDueOn', () => {
  it('starts an interval chore today', () => {
    expect(firstDueOn({ kind: 'interval', everyDays: 3 }, date('2024-05-10'))).toBe('2024-05-10');
  });

  it('uses today when the weekday already matches', () => {
    // 2024-05-10 is a Friday (ISO 5).
    expect(firstDueOn({ kind: 'weekly', weekdays: [5] }, date('2024-05-10'))).toBe('2024-05-10');
  });

  it('finds the next matching weekday, wrapping over the week', () => {
    expect(firstDueOn({ kind: 'weekly', weekdays: [1] }, date('2024-05-10'))).toBe('2024-05-13');
    expect(firstDueOn({ kind: 'weekly', weekdays: [2, 6] }, date('2024-05-10'))).toBe('2024-05-11');
  });

  it('wraps a weekly chore across the new year', () => {
    // 2024-12-30 is a Monday; next Sunday is in 2025.
    expect(firstDueOn({ kind: 'weekly', weekdays: [7] }, date('2024-12-30'))).toBe('2025-01-05');
  });

  it('uses today when the day of month already matches', () => {
    expect(firstDueOn({ kind: 'monthly', dayOfMonth: 15 }, date('2024-05-15'))).toBe('2024-05-15');
  });

  it('rolls a monthly chore into the next month', () => {
    expect(firstDueOn({ kind: 'monthly', dayOfMonth: 1 }, date('2024-05-15'))).toBe('2024-06-01');
    expect(firstDueOn({ kind: 'monthly', dayOfMonth: 15 }, date('2024-12-20'))).toBe('2025-01-15');
  });

  it('clamps a monthly chore to the length of a short month', () => {
    expect(firstDueOn({ kind: 'monthly', dayOfMonth: 31 }, date('2024-02-01'))).toBe('2024-02-29');
    expect(firstDueOn({ kind: 'monthly', dayOfMonth: 31 }, date('2023-02-01'))).toBe('2023-02-28');
    expect(firstDueOn({ kind: 'monthly', dayOfMonth: 30 }, date('2024-02-01'))).toBe('2024-02-29');
  });

  it('supports the last day of the month', () => {
    expect(firstDueOn({ kind: 'monthly', dayOfMonth: 'last' }, date('2024-02-01'))).toBe(
      '2024-02-29',
    );
    expect(firstDueOn({ kind: 'monthly', dayOfMonth: 'last' }, date('2023-04-30'))).toBe(
      '2023-04-30',
    );
  });
});

describe('nextDueOn', () => {
  it('schedules an interval chore from the completion date', () => {
    expect(
      nextDueOn(
        { kind: 'interval', everyDays: 3 },
        { completedOn: date('2024-05-10'), previousDueOn: date('2024-05-01') },
      ),
    ).toBe('2024-05-13');
  });

  it('ignores the previous due date for interval chores completed early', () => {
    expect(
      nextDueOn(
        { kind: 'interval', everyDays: 7 },
        { completedOn: date('2024-05-01'), previousDueOn: date('2024-05-10') },
      ),
    ).toBe('2024-05-08');
  });

  it('never repeats a weekly occurrence already covered', () => {
    // Completed on Friday 2024-05-10 a task that was due Monday 2024-05-06.
    expect(
      nextDueOn(
        { kind: 'weekly', weekdays: [1] },
        { completedOn: date('2024-05-10'), previousDueOn: date('2024-05-06') },
      ),
    ).toBe('2024-05-13');
  });

  it('moves strictly past a weekly occurrence completed on its own due date', () => {
    expect(
      nextDueOn(
        { kind: 'weekly', weekdays: [1, 4] },
        { completedOn: date('2024-05-06'), previousDueOn: date('2024-05-06') },
      ),
    ).toBe('2024-05-09');
  });

  it('honours a future previous due date when the chore is completed early', () => {
    expect(
      nextDueOn(
        { kind: 'weekly', weekdays: [1] },
        { completedOn: date('2024-05-01'), previousDueOn: date('2024-05-06') },
      ),
    ).toBe('2024-05-13');
  });

  it('walks a clamped monthly chore month by month', () => {
    const recurrence = { kind: 'monthly', dayOfMonth: 31 } as const;
    const jan = nextDueOn(recurrence, {
      completedOn: date('2024-01-31'),
      previousDueOn: date('2024-01-31'),
    });
    expect(jan).toBe('2024-02-29');
    expect(nextDueOn(recurrence, { completedOn: jan, previousDueOn: jan })).toBe('2024-03-31');
  });

  it('walks the last day of the month across a year boundary', () => {
    expect(
      nextDueOn(
        { kind: 'monthly', dayOfMonth: 'last' },
        { completedOn: date('2024-12-31'), previousDueOn: date('2024-12-31') },
      ),
    ).toBe('2025-01-31');
  });

  it('works without a previous due date', () => {
    expect(nextDueOn({ kind: 'weekly', weekdays: [3] }, { completedOn: date('2024-05-10') })).toBe(
      '2024-05-15',
    );
  });
});
