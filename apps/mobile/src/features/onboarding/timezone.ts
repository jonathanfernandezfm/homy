import { isTimeZone } from '@hofy/domain';

/**
 * Which time zone a new household gets.
 *
 * It matters more than it looks: the zone decides when "today" starts, when a
 * reminder fires and which day a log lands on (spec §3.1). Onboarding therefore
 * does not ask — a zone picker as the second question of a first run is a wall —
 * it detects, shows what it found, and leaves changing it to the household
 * settings.
 */

/** The zone used when the device will not say, or says something unusable. */
export const FALLBACK_TIME_ZONE = 'UTC';

/**
 * The first candidate the domain recognises as an IANA zone name.
 *
 * `expo-localization` is the caller's business: this takes plain strings so it
 * can be tested against the values a real device reports — including the ones
 * that are not zones at all (`GMT+2`, an empty string, `undefined` on a browser
 * that has no `resolvedOptions().timeZone`).
 */
export function pickTimeZone(candidates: readonly (string | null | undefined)[]): string {
  for (const candidate of candidates) {
    if (typeof candidate === 'string' && isTimeZone(candidate)) return candidate;
  }
  return FALLBACK_TIME_ZONE;
}

/**
 * How a zone reads on screen: `Europe/Madrid` → `Europe · Madrid`, with
 * underscores spelled out. The raw name is what the API stores; this is only
 * ever the label beside it.
 */
export function formatTimeZone(zone: string): string {
  return zone.split('/').join(' · ').replaceAll('_', ' ');
}
