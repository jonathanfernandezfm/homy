import type { LocalDate, LocalTime } from './local-date.js';
import { compareLocalDate, compareLocalTime, diffDays } from './local-date.js';

/** How many days after the due date a task keeps nudging its owner. */
export const REMINDER_TRAIL_DAYS = 3;

export type ReminderTone = 'due_today' | 'still_waiting';

export interface RemindableInput {
  readonly dueOn: LocalDate;
  readonly lastRemindedOn?: LocalDate | null;
  readonly today: LocalDate;
  /** Household-local wall clock at the moment of the scheduler tick. */
  readonly localTime: LocalTime;
  readonly reminderTime: LocalTime;
}

/**
 * A task earns one reminder per local day, from its due date until three days
 * later, and never before the household's reminder time.
 */
export function isRemindable({
  dueOn,
  lastRemindedOn,
  today,
  localTime,
  reminderTime,
}: RemindableInput): boolean {
  const age = diffDays(dueOn, today);
  if (!Number.isInteger(age)) return false;
  if (age < 0 || age > REMINDER_TRAIL_DAYS) return false;
  if (lastRemindedOn !== null && lastRemindedOn !== undefined) {
    if (!Number.isInteger(diffDays(lastRemindedOn, today))) return false;
    if (compareLocalDate(lastRemindedOn, today) >= 0) return false;
  }
  return compareLocalTime(localTime, reminderTime) >= 0;
}

export function reminderTone(dueOn: LocalDate, today: LocalDate): ReminderTone {
  return compareLocalDate(today, dueOn) <= 0 ? 'due_today' : 'still_waiting';
}
