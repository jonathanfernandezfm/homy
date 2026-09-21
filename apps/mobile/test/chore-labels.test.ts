import { type LocalDate, parseLocalDate } from '@hofy/domain';
import type { TFunction } from 'i18next';
import { describe, expect, it } from 'vitest';
import {
  archivedSummary,
  assignmentSummary,
  dueSummary,
  lastDoneSummary,
  recurrenceSummary,
  rotationPeriodLabel,
  weekdayLabel,
  weekdayLongLabel,
} from '../src/features/chores/chore-labels';

/**
 * A `t` that prints the key and whatever it was given, so a test asserts the
 * *decision* — which sentence, with which number — rather than the English
 * wording, which belongs to `en.ts` and may be reworded without breaking this.
 */
const t = ((key: string, values?: Record<string, unknown>) =>
  values === undefined ? key : `${key}(${JSON.stringify(values)})`) as unknown as TFunction;

const TODAY: LocalDate = parseLocalDate('2026-09-20');

const NAMES: Readonly<Record<string, string>> = {
  'member-ana': 'Ana',
  'member-luis': 'Luis',
};
const nameOf = (memberId: string): string | null => NAMES[memberId] ?? null;

describe('recurrenceSummary', () => {
  it('says a one-off chore only happens once', () => {
    expect(recurrenceSummary(t, null)).toBe('chores.repeatNever');
  });

  it('says "every day" rather than "every 1 days"', () => {
    expect(recurrenceSummary(t, { kind: 'interval', everyDays: 1 })).toBe('chores.repeatDaily');
  });

  it('counts the days of a longer interval', () => {
    expect(recurrenceSummary(t, { kind: 'interval', everyDays: 3 })).toBe(
      'chores.repeatInterval({"count":3})',
    );
  });

  it('lists the weekdays it lands on', () => {
    expect(recurrenceSummary(t, { kind: 'weekly', weekdays: [1, 3, 5] })).toBe(
      'chores.repeatWeeklyDays({"days":"chores.weekdayShort.mon, chores.weekdayShort.wed, chores.weekdayShort.fri"})',
    );
  });

  it('separates a numbered day of the month from the last one', () => {
    expect(recurrenceSummary(t, { kind: 'monthly', dayOfMonth: 15 })).toBe(
      'chores.repeatMonthlyDay({"day":15})',
    );
    expect(recurrenceSummary(t, { kind: 'monthly', dayOfMonth: 'last' })).toBe(
      'chores.repeatMonthlyLast',
    );
  });
});

describe('weekdayLabel and rotationPeriodLabel', () => {
  it('maps the ISO weekday number onto the copy key, Monday first', () => {
    expect(weekdayLabel(t, 1)).toBe('chores.weekdayShort.mon');
    expect(weekdayLabel(t, 7)).toBe('chores.weekdayShort.sun');
    expect(weekdayLongLabel(t, 6)).toBe('chores.weekdayLong.sat');
  });

  it('never renders an out-of-range weekday as a missing key', () => {
    expect(weekdayLabel(t, 0)).toBe('chores.weekdayShort.mon');
    expect(weekdayLabel(t, 9)).toBe('chores.weekdayShort.mon');
  });

  it('has a phrase for each rotation period', () => {
    expect(rotationPeriodLabel(t, 'occurrence')).toBe('chores.rotationOccurrence');
    expect(rotationPeriodLabel(t, 'week')).toBe('chores.rotationWeek');
    expect(rotationPeriodLabel(t, 'month')).toBe('chores.rotationMonth');
  });
});

describe('assignmentSummary', () => {
  it('says anyone can do it', () => {
    expect(assignmentSummary(t, { mode: 'anyone' }, nameOf)).toBe('chores.assignmentAnyone');
  });

  it('names the one person it belongs to', () => {
    expect(assignmentSummary(t, { mode: 'fixed', memberId: 'member-ana' }, nameOf)).toBe('Ana');
  });

  it('lists a rotation with the period it turns on', () => {
    expect(
      assignmentSummary(
        t,
        { mode: 'rotate', memberIds: ['member-ana', 'member-luis'], period: 'week' },
        nameOf,
      ),
    ).toBe('chores.assignmentRotateSummary({"names":"Ana, Luis","period":"chores.rotationWeek"})');
  });

  it('skips somebody who left, the way the rules do', () => {
    expect(
      assignmentSummary(
        t,
        { mode: 'rotate', memberIds: ['member-ana', 'member-gone'], period: 'occurrence' },
        nameOf,
      ),
    ).toBe('chores.assignmentRotateSummary({"names":"Ana","period":"chores.rotationOccurrence"})');
  });

  it('does not pretend a chore belongs to somebody who is gone', () => {
    expect(assignmentSummary(t, { mode: 'fixed', memberId: 'member-gone' }, nameOf)).toBe(
      'chores.assignmentGone',
    );
    expect(
      assignmentSummary(t, { mode: 'rotate', memberIds: ['member-gone'], period: 'week' }, nameOf),
    ).toBe('chores.assignmentGone');
  });
});

describe('dueSummary', () => {
  it('says there is nothing open when there is no task', () => {
    expect(dueSummary(t, null, TODAY)).toBe('chores.noOpenTask');
  });

  it('reads today, tomorrow and further out', () => {
    expect(dueSummary(t, parseLocalDate('2026-09-20'), TODAY)).toBe('home.dueToday');
    expect(dueSummary(t, parseLocalDate('2026-09-21'), TODAY)).toBe('chores.dueTomorrow');
    expect(dueSummary(t, parseLocalDate('2026-09-24'), TODAY)).toBe(
      'chores.dueInDays({"count":4})',
    );
  });

  it('describes an overdue task by when it was due, never by how late it is', () => {
    expect(dueSummary(t, parseLocalDate('2026-09-19'), TODAY)).toBe(
      'home.overdue({"when":"home.whenYesterday"})',
    );
    expect(dueSummary(t, parseLocalDate('2026-09-16'), TODAY)).toBe(
      'home.overdue({"when":"home.whenDays({\\"count\\":4})"})',
    );
  });
});

describe('lastDoneSummary', () => {
  it('says so plainly when nobody has done it yet', () => {
    expect(lastDoneSummary(t, null, TODAY)).toBe('chores.lastDoneNever');
  });

  it('reads today, yesterday and older', () => {
    expect(lastDoneSummary(t, parseLocalDate('2026-09-20'), TODAY)).toBe('chores.lastDoneToday');
    expect(lastDoneSummary(t, parseLocalDate('2026-09-19'), TODAY)).toBe(
      'chores.lastDoneYesterday',
    );
    expect(lastDoneSummary(t, parseLocalDate('2026-09-13'), TODAY)).toBe(
      'chores.lastDoneDays({"count":7})',
    );
  });

  it('treats a log from a household ahead of the reader as today', () => {
    expect(lastDoneSummary(t, parseLocalDate('2026-09-21'), TODAY)).toBe('chores.lastDoneToday');
  });
});

describe('archivedSummary', () => {
  it('reads today, yesterday and older', () => {
    expect(archivedSummary(t, parseLocalDate('2026-09-20'), TODAY)).toBe('chores.archivedToday');
    expect(archivedSummary(t, parseLocalDate('2026-09-19'), TODAY)).toBe(
      'chores.archivedYesterday',
    );
    expect(archivedSummary(t, parseLocalDate('2026-09-10'), TODAY)).toBe(
      'chores.archivedDays({"count":10})',
    );
  });

  it('falls back to the plain title with no date', () => {
    expect(archivedSummary(t, null, TODAY)).toBe('chores.archivedTitle');
  });
});
