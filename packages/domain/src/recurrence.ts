import { z } from 'zod';
import type { LocalDate } from './local-date.js';
import {
  addDays,
  addMonths,
  daysInMonth,
  isoWeekday,
  localDateOf,
  maxLocalDate,
  partsOf,
  startOfMonth,
} from './local-date.js';

const DAYS_PER_WEEK = 7;

const isoWeekdaySchema = z.int().min(1).max(7);

export const recurrenceSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('interval'), everyDays: z.int().min(1).max(365) }),
  z.object({
    kind: z.literal('weekly'),
    weekdays: z
      .array(isoWeekdaySchema)
      .min(1)
      .transform((weekdays) => [...new Set(weekdays)].sort((a, b) => a - b)),
  }),
  z.object({
    kind: z.literal('monthly'),
    dayOfMonth: z.union([z.int().min(1).max(31), z.literal('last')]),
  }),
]);

export type Recurrence = z.infer<typeof recurrenceSchema>;

/** The day a monthly chore falls on in one concrete month, clamped to its length. */
function monthlyDayIn(year: number, month: number, dayOfMonth: number | 'last'): number {
  const length = daysInMonth(year, month);
  return dayOfMonth === 'last' ? length : Math.min(dayOfMonth, length);
}

function nextWeeklyMatch(weekdays: readonly number[], from: LocalDate): LocalDate {
  const current = isoWeekday(from);
  const offsets = weekdays.map((weekday) => (weekday - current + DAYS_PER_WEEK) % DAYS_PER_WEEK);
  return addDays(from, Math.min(...offsets));
}

function nextMonthlyMatch(dayOfMonth: number | 'last', from: LocalDate): LocalDate {
  const { year, month, day } = partsOf(from);
  const thisMonth = monthlyDayIn(year, month, dayOfMonth);
  if (thisMonth >= day) return localDateOf(year, month, thisMonth);
  const next = partsOf(addMonths(startOfMonth(from), 1));
  return localDateOf(next.year, next.month, monthlyDayIn(next.year, next.month, dayOfMonth));
}

/** The first date on or after `from` that the recurrence lands on. */
function matchOnOrAfter(recurrence: Recurrence, from: LocalDate): LocalDate {
  switch (recurrence.kind) {
    case 'interval':
      return from;
    case 'weekly':
      return nextWeeklyMatch(recurrence.weekdays, from);
    case 'monthly':
      return nextMonthlyMatch(recurrence.dayOfMonth, from);
  }
}

/** Due date of the first task materialized for a chore starting `today`. */
export function firstDueOn(recurrence: Recurrence, today: LocalDate): LocalDate {
  return matchOnOrAfter(recurrence, today);
}

export interface NextDueContext {
  readonly completedOn: LocalDate;
  /** Due date of the task just completed, when the chore had one. */
  readonly previousDueOn?: LocalDate | null;
}

/**
 * Due date of the successor task. Interval chores float from the completion
 * date; calendar chores take the first slot strictly after both the completion
 * and the occurrence that was just closed, so a missed occurrence never repeats.
 */
export function nextDueOn(recurrence: Recurrence, context: NextDueContext): LocalDate {
  const { completedOn, previousDueOn } = context;
  if (recurrence.kind === 'interval') return addDays(completedOn, recurrence.everyDays);
  const covered =
    previousDueOn === undefined || previousDueOn === null
      ? completedOn
      : maxLocalDate(completedOn, previousDueOn);
  return matchOnOrAfter(recurrence, addDays(covered, 1));
}
