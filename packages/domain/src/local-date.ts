declare const localDateBrand: unique symbol;

/**
 * A calendar date (`YYYY-MM-DD`) interpreted in a household's timezone.
 * All arithmetic here is proleptic-Gregorian and timezone free; the only
 * functions that touch a timezone are `toLocalDate` and `localTimeOf`.
 */
export type LocalDate = string & { readonly [localDateBrand]: true };

/** A wall-clock time of day, `HH:mm` on a 24 hour clock. */
export type LocalTime = string;

const LOCAL_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const MONTH_LENGTHS: readonly number[] = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const MIN_YEAR = 1;
const MAX_YEAR = 9999;
const DAYS_PER_WEEK = 7;

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function daysInMonth(year: number, month: number): number {
  const length = MONTH_LENGTHS[month - 1];
  if (length === undefined) throw new RangeError(`Month out of range: ${month}`);
  return month === 2 && isLeapYear(year) ? 29 : length;
}

export function isLocalDate(value: unknown): value is LocalDate {
  if (typeof value !== 'string') return false;
  const match = LOCAL_DATE_PATTERN.exec(value);
  if (match === null) return false;
  const [, rawYear, rawMonth, rawDay] = match;
  if (rawYear === undefined || rawMonth === undefined || rawDay === undefined) return false;
  const year = Number(rawYear);
  const month = Number(rawMonth);
  const day = Number(rawDay);
  if (year < MIN_YEAR || year > MAX_YEAR) return false;
  if (month < 1 || month > 12) return false;
  return day >= 1 && day <= daysInMonth(year, month);
}

export function parseLocalDate(value: string): LocalDate {
  if (!isLocalDate(value)) throw new RangeError(`Not a local date: ${String(value)}`);
  return value;
}

export interface CalendarParts {
  readonly year: number;
  readonly month: number;
  readonly day: number;
}

export function partsOf(date: LocalDate): CalendarParts {
  return {
    year: Number(date.slice(0, 4)),
    month: Number(date.slice(5, 7)),
    day: Number(date.slice(8, 10)),
  };
}

function pad(value: number, width: number): string {
  return String(value).padStart(width, '0');
}

export function localDateOf(year: number, month: number, day: number): LocalDate {
  return parseLocalDate(`${pad(year, 4)}-${pad(month, 2)}-${pad(day, 2)}`);
}

/**
 * Days since 1970-01-01 (Howard Hinnant's `days_from_civil`). Used instead of
 * `Date.UTC` because that maps years 0–99 into the 20th century.
 */
function epochDayFromParts({ year, month, day }: CalendarParts): number {
  const shiftedYear = month <= 2 ? year - 1 : year;
  const era = Math.floor(shiftedYear / 400);
  const yearOfEra = shiftedYear - era * 400;
  const dayOfYear = Math.floor((153 * (month + (month > 2 ? -3 : 9)) + 2) / 5) + day - 1;
  const dayOfEra =
    yearOfEra * 365 + Math.floor(yearOfEra / 4) - Math.floor(yearOfEra / 100) + dayOfYear;
  return era * 146097 + dayOfEra - 719468;
}

function partsFromEpochDay(epochDay: number): CalendarParts {
  const shifted = epochDay + 719468;
  const era = Math.floor(shifted / 146097);
  const dayOfEra = shifted - era * 146097;
  const yearOfEra = Math.floor(
    (dayOfEra -
      Math.floor(dayOfEra / 1460) +
      Math.floor(dayOfEra / 36524) -
      Math.floor(dayOfEra / 146096)) /
      365,
  );
  const year = yearOfEra + era * 400;
  const dayOfYear =
    dayOfEra - (365 * yearOfEra + Math.floor(yearOfEra / 4) - Math.floor(yearOfEra / 100));
  const monthIndex = Math.floor((5 * dayOfYear + 2) / 153);
  const day = dayOfYear - Math.floor((153 * monthIndex + 2) / 5) + 1;
  const month = monthIndex + (monthIndex < 10 ? 3 : -9);
  return { year: month <= 2 ? year + 1 : year, month, day };
}

export function epochDayOf(date: LocalDate): number {
  return epochDayFromParts(partsOf(date));
}

export function localDateFromEpochDay(epochDay: number): LocalDate {
  if (!Number.isInteger(epochDay))
    throw new RangeError(`Epoch day must be an integer: ${epochDay}`);
  const { year, month, day } = partsFromEpochDay(epochDay);
  if (year < MIN_YEAR || year > MAX_YEAR) throw new RangeError(`Date out of range: year ${year}`);
  return localDateOf(year, month, day);
}

export function addDays(date: LocalDate, days: number): LocalDate {
  if (!Number.isInteger(days)) throw new RangeError(`Day offset must be an integer: ${days}`);
  return localDateFromEpochDay(epochDayOf(date) + days);
}

/** Signed day count from `from` to `to`; positive when `to` is later. */
export function diffDays(from: LocalDate, to: LocalDate): number {
  return epochDayOf(to) - epochDayOf(from);
}

export function compareLocalDate(a: LocalDate, b: LocalDate): -1 | 0 | 1 {
  if (a < b) return -1;
  return a > b ? 1 : 0;
}

export function minLocalDate(a: LocalDate, b: LocalDate): LocalDate {
  return a <= b ? a : b;
}

export function maxLocalDate(a: LocalDate, b: LocalDate): LocalDate {
  return a >= b ? a : b;
}

/** ISO-8601 weekday: 1 = Monday … 7 = Sunday. 1970-01-01 was a Thursday. */
export function isoWeekday(date: LocalDate): number {
  const epochDay = epochDayOf(date);
  return ((((epochDay + 3) % DAYS_PER_WEEK) + DAYS_PER_WEEK) % DAYS_PER_WEEK) + 1;
}

export function startOfIsoWeek(date: LocalDate): LocalDate {
  return addDays(date, 1 - isoWeekday(date));
}

/** Whole ISO weeks between the weeks containing `from` and `to`. */
export function isoWeeksBetween(from: LocalDate, to: LocalDate): number {
  return diffDays(startOfIsoWeek(from), startOfIsoWeek(to)) / DAYS_PER_WEEK;
}

/** Calendar months between `from` and `to`, ignoring the day of month. */
export function monthsBetween(from: LocalDate, to: LocalDate): number {
  const a = partsOf(from);
  const b = partsOf(to);
  return (b.year - a.year) * 12 + (b.month - a.month);
}

export function startOfMonth(date: LocalDate): LocalDate {
  const { year, month } = partsOf(date);
  return localDateOf(year, month, 1);
}

export function addMonths(date: LocalDate, months: number): LocalDate {
  const { year, month, day } = partsOf(date);
  const total = year * 12 + (month - 1) + months;
  const nextYear = Math.floor(total / 12);
  const nextMonth = total - nextYear * 12 + 1;
  return localDateOf(nextYear, nextMonth, Math.min(day, daysInMonth(nextYear, nextMonth)));
}

const zonedFormatters = new Map<string, Intl.DateTimeFormat>();

function zonedFormatter(timeZone: string): Intl.DateTimeFormat {
  const cached = zonedFormatters.get(timeZone);
  if (cached !== undefined) return cached;
  // Throws RangeError for an unknown IANA zone, which is what callers expect.
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
  zonedFormatters.set(timeZone, formatter);
  return formatter;
}

interface ZonedParts extends CalendarParts {
  readonly hour: number;
  readonly minute: number;
}

function zonedPartsOf(instant: Date, timeZone: string): ZonedParts {
  if (Number.isNaN(instant.getTime())) throw new RangeError('Invalid instant');
  const values = new Map<string, string>();
  for (const part of zonedFormatter(timeZone).formatToParts(instant)) {
    values.set(part.type, part.value);
  }
  const read = (type: string): number => {
    const value = values.get(type);
    if (value === undefined) throw new RangeError(`Missing ${type} for zone ${timeZone}`);
    return Number(value);
  };
  return {
    year: read('year'),
    month: read('month'),
    day: read('day'),
    hour: read('hour'),
    minute: read('minute'),
  };
}

/** The calendar date an instant falls on in `timeZone`. */
export function toLocalDate(instant: Date, timeZone: string): LocalDate {
  const { year, month, day } = zonedPartsOf(instant, timeZone);
  return localDateOf(year, month, day);
}

const HOURS_PER_DAY = 24;

/** The wall-clock `HH:mm` an instant falls on in `timeZone`. */
export function localTimeOf(instant: Date, timeZone: string): LocalTime {
  // `hourCycle: 'h23'` asks for a 00-23 clock, but an engine that ignores it
  // (seen on Hermes) answers with a 12-hour clock and a `dayPeriod` part
  // instead. Reading `hour` off that silently would misread noon as midnight,
  // so this fails loudly rather than guessing which 12 hours were meant.
  const hasDayPeriod = zonedFormatter(timeZone)
    .formatToParts(instant)
    .some((part) => part.type === 'dayPeriod');
  if (hasDayPeriod) {
    throw new RangeError(`Zone ${timeZone} produced a 12-hour clock; hourCycle 'h23' was ignored`);
  }

  const { hour, minute } = zonedPartsOf(instant, timeZone);
  // Defensive: some engines report midnight as hour 24 even under 'h23'.
  return `${pad(hour % HOURS_PER_DAY, 2)}:${pad(minute, 2)}`;
}

const LOCAL_TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

export function isLocalTime(value: unknown): value is LocalTime {
  return typeof value === 'string' && LOCAL_TIME_PATTERN.test(value);
}

/** Compares two `HH:mm` times; lexicographic order matches chronological order. */
export function compareLocalTime(a: LocalTime, b: LocalTime): -1 | 0 | 1 {
  if (a < b) return -1;
  return a > b ? 1 : 0;
}
