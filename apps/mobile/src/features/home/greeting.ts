/**
 * Good morning, good afternoon, good evening.
 *
 * A one-line rule with three boundaries, which is exactly the sort of thing that
 * ends up saying "good evening" at four in the afternoon. It reads the hour it is
 * given rather than the clock, so the test can walk the whole day.
 */

export type GreetingKey =
  | 'home.greetingMorning'
  | 'home.greetingAfternoon'
  | 'home.greetingEvening';

/** Local hours at which the greeting changes. */
const AFTERNOON_FROM = 12;
const EVENING_FROM = 19;

export function greetingKeyFor(hour: number): GreetingKey {
  // An hour that is not an hour (a broken clock, a NaN from a date) gets the
  // neutral one rather than throwing on the first line of the first screen.
  if (!Number.isFinite(hour)) return 'home.greetingMorning';
  if (hour >= EVENING_FROM) return 'home.greetingEvening';
  return hour >= AFTERNOON_FROM ? 'home.greetingAfternoon' : 'home.greetingMorning';
}

/** The greeting for a moment, in the reader's own device timezone. */
export function greetingKeyAt(now: Date): GreetingKey {
  return greetingKeyFor(now.getHours());
}
