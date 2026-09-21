import {
  type Assignment,
  type ChoreArea,
  diffDays,
  type LocalDate,
  type LocalTime,
  type Recurrence,
  type RotationPeriod,
} from '@homy/domain';
import type { TFunction } from 'i18next';

/**
 * Everything a chore's schedule has to say, in words.
 *
 * These take `t` rather than returning a key and its parameters, the same way
 * `today-labels.ts` does: "every day" versus "every 2 days" and "tomorrow"
 * versus "in 4 days" are copy decisions, and a component is not where a copy
 * decision can be tested.
 *
 * The voice is spec §1's. A chore nobody has done yet is "not logged yet",
 * never "overdue by"; a chore that was due last week is described by *when it
 * was due*, and no sentence here counts what somebody failed to do.
 */

/**
 * ISO weekday (1 = Monday, spec §3.1) → the copy key's own name. The copy is
 * keyed by name rather than by number so i18next can type it; this array is
 * the one place the two conventions meet.
 */
const WEEKDAY_KEYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;

type WeekdayKey = (typeof WEEKDAY_KEYS)[number];

function weekdayKey(weekday: number): WeekdayKey {
  return WEEKDAY_KEYS[weekday - 1] ?? 'mon';
}

/** The three-letter chip label. */
export function weekdayLabel(t: TFunction, weekday: number): string {
  return t(`chores.weekdayShort.${weekdayKey(weekday)}` as 'chores.weekdayShort.mon');
}

/** The spelled-out name, for a screen reader and for the schedule sentence. */
export function weekdayLongLabel(t: TFunction, weekday: number): string {
  return t(`chores.weekdayLong.${weekdayKey(weekday)}` as 'chores.weekdayLong.mon');
}

export function areaLabel(t: TFunction, area: ChoreArea): string {
  return t(`area.${area}` as 'area.kitchen');
}

/**
 * Joins names with a comma. Deliberately not `Intl.ListFormat`: Hermes has
 * shipped without parts of `Intl` before (spec §2), and a rotation that renders
 * as `undefined` on a phone is a worse trade than one that reads
 * "Ana, Luis, Mía" in both languages.
 */
function joinNames(names: readonly string[]): string {
  return names.join(', ');
}

export function recurrenceSummary(t: TFunction, recurrence: Recurrence | null): string {
  if (recurrence === null) return t('chores.repeatNever');

  switch (recurrence.kind) {
    case 'interval':
      return recurrence.everyDays === 1
        ? t('chores.repeatDaily')
        : t('chores.repeatInterval', { count: recurrence.everyDays });
    case 'weekly':
      return t('chores.repeatWeeklyDays', {
        days: joinNames(recurrence.weekdays.map((weekday) => weekdayLabel(t, weekday))),
      });
    case 'monthly':
      return recurrence.dayOfMonth === 'last'
        ? t('chores.repeatMonthlyLast')
        : t('chores.repeatMonthlyDay', { day: recurrence.dayOfMonth });
  }
}

export function rotationPeriodLabel(t: TFunction, period: RotationPeriod): string {
  switch (period) {
    case 'occurrence':
      return t('chores.rotationOccurrence');
    case 'week':
      return t('chores.rotationWeek');
    case 'month':
      return t('chores.rotationMonth');
  }
}

/**
 * Who does it, given a way of looking a membership id up. A member who has
 * since left the household has no name to show, so the sentence falls back to
 * what the rules actually do with them: they are skipped (spec §3.1).
 */
export function assignmentSummary(
  t: TFunction,
  assignment: Assignment,
  nameOf: (memberId: string) => string | null,
): string {
  if (assignment.mode === 'anyone') return t('chores.assignmentAnyone');

  if (assignment.mode === 'fixed') {
    const name = nameOf(assignment.memberId);
    return name === null ? t('chores.assignmentGone') : name;
  }

  const names = assignment.memberIds
    .map(nameOf)
    .filter((name): name is string => name !== null && name.length > 0);
  if (names.length === 0) return t('chores.assignmentGone');

  return t('chores.assignmentRotateSummary', {
    names: joinNames(names),
    period: rotationPeriodLabel(t, assignment.period),
  });
}

export function reminderSummary(t: TFunction, reminderTime: LocalTime | null): string {
  return reminderTime === null
    ? t('chores.reminderNone')
    : t('chores.reminderAt', { time: reminderTime });
}

/** How long a repeating chore's next turn is away, or why there is no turn. */
export function dueSummary(t: TFunction, dueOn: LocalDate | null, today: LocalDate): string {
  if (dueOn === null) return t('chores.noOpenTask');

  const days = diffDays(today, dueOn);
  if (days === 0) return t('home.dueToday');
  if (days === 1) return t('chores.dueTomorrow');
  if (days > 1) return t('chores.dueInDays', { count: days });

  const late = -days;
  const when = late === 1 ? t('home.whenYesterday') : t('home.whenDays', { count: late });
  return t('home.overdue', { when });
}

/** When the chore was last done, in the same relative voice. */
export function lastDoneSummary(
  t: TFunction,
  lastDoneOn: LocalDate | null,
  today: LocalDate,
): string {
  if (lastDoneOn === null) return t('chores.lastDoneNever');

  const ago = diffDays(lastDoneOn, today);
  if (ago <= 0) return t('chores.lastDoneToday');
  if (ago === 1) return t('chores.lastDoneYesterday');
  return t('chores.lastDoneDays', { count: ago });
}

/** The one line under an archived chore: when it was retired. */
export function archivedSummary(
  t: TFunction,
  archivedOn: LocalDate | null,
  today: LocalDate,
): string {
  if (archivedOn === null) return t('chores.archivedTitle');
  const ago = diffDays(archivedOn, today);
  if (ago <= 0) return t('chores.archivedToday');
  if (ago === 1) return t('chores.archivedYesterday');
  return t('chores.archivedDays', { count: ago });
}
