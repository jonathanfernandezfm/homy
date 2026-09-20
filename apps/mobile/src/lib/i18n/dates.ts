import { diffDays, isoWeekday, type LocalDate, partsOf } from '@homy/domain';
import type { TFunction } from 'i18next';

/**
 * Local dates, in words.
 *
 * Three screens group things by day — the activity feed, the points ledger, a
 * chart axis — and all three need the same two sentences: "Today" for the day
 * the household is currently in, and a plain "Sat 20 Sep" for every other one.
 *
 * Assembled from parts rather than from `Intl.DateTimeFormat`, for the reason
 * `chore-labels.ts` gives about `Intl.ListFormat`: Hermes has shipped without
 * pieces of `Intl` before (spec §2), and a feed heading that reads `undefined`
 * is a worse trade than one that is a little plain. The parts come from
 * `partsOf`, which is pure arithmetic on the date string and therefore cannot
 * drift with the device's own timezone.
 *
 * Every date handed in here is already a `LocalDate` in the *household's* zone
 * (`lib/local-today.ts`); nothing in this file reads a clock.
 */

/**
 * ISO weekday (1 = Monday, spec §3.1) → the copy key's name. The same seven
 * keys the chore editor's weekday chips use, so a household reads "Mon" the
 * same way wherever it appears.
 */
const WEEKDAY_KEYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;

const MONTH_KEYS = [
  'jan',
  'feb',
  'mar',
  'apr',
  'may',
  'jun',
  'jul',
  'aug',
  'sep',
  'oct',
  'nov',
  'dec',
] as const;

export function weekdayShortLabel(t: TFunction, weekday: number): string {
  const key = WEEKDAY_KEYS[weekday - 1] ?? 'mon';
  return t(`chores.weekdayShort.${key}` as 'chores.weekdayShort.mon');
}

export function monthShortLabel(t: TFunction, month: number): string {
  const key = MONTH_KEYS[month - 1] ?? 'jan';
  return t(`common.monthShort.${key}` as 'common.monthShort.jan');
}

/** "20 Sep" — short enough for a chart tick. */
export function shortDateLabel(t: TFunction, date: LocalDate): string {
  const { month, day } = partsOf(date);
  return t('common.dayShort', { day, month: monthShortLabel(t, month) });
}

/** "Sat 20 Sep" — the same date with its weekday, for a list heading. */
export function longDateLabel(t: TFunction, date: LocalDate): string {
  const { month, day } = partsOf(date);
  return t('common.dayMonth', {
    weekday: weekdayShortLabel(t, isoWeekday(date)),
    day,
    month: monthShortLabel(t, month),
  });
}

/**
 * The heading over a day's worth of entries: "Today", "Yesterday", or the date.
 *
 * Both dates are in the household's zone, so a reader in another country sees
 * the same heading over the same entries as everyone else in the house.
 */
export function dayHeadingLabel(t: TFunction, date: LocalDate, today: LocalDate): string {
  const distance = diffDays(date, today);
  if (distance === 0) return t('common.today');
  if (distance === 1) return t('common.yesterday');
  return longDateLabel(t, date);
}
