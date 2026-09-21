import { FALLBACK_LANGUAGE, type Language, SUPPORTED_LANGUAGES } from './languages';

/**
 * Which language Hofy speaks, and where that answer comes from.
 *
 * Three choices rather than two. "Follow this device" is a real preference and
 * not the same as picking English: somebody who moves a phone between languages
 * expects the app to move with it, and storing the *resolved* language at the
 * moment they chose would quietly freeze it. So the stored value is the
 * preference, and the language is derived from it every time.
 *
 * The API stores a `locale` too, because push copy is written on the server in
 * the reader's language (spec §5) — and a server has no idea what a device is
 * set to. So `device` is resolved before it travels: the API always receives a
 * concrete language, and a notification never disagrees with the screen it
 * opens.
 */

export const LANGUAGE_PREFERENCES = ['device', ...SUPPORTED_LANGUAGES] as const;
export type LanguagePreference = (typeof LANGUAGE_PREFERENCES)[number];

/** Nobody has chosen yet, which is not the same as having chosen English. */
export const DEFAULT_LANGUAGE_PREFERENCE: LanguagePreference = 'device';

/**
 * Reads the stored value. Anything unrecognised — written by an older build, a
 * half-finished write, a corrupted store — falls back to following the device,
 * which is what somebody who has never opened this screen already gets.
 */
export function parseLanguagePreference(stored: string | null | undefined): LanguagePreference {
  return LANGUAGE_PREFERENCES.find((value) => value === stored) ?? DEFAULT_LANGUAGE_PREFERENCE;
}

/** The language to actually speak, given the preference and what the device says. */
export function effectiveLanguage(
  preference: LanguagePreference,
  deviceLanguage: Language,
): Language {
  if (preference === 'device') return deviceLanguage;
  return SUPPORTED_LANGUAGES.find((known) => known === preference) ?? FALLBACK_LANGUAGE;
}

/**
 * Whether the server-side `locale` has to be updated for this choice.
 *
 * `me.update` is a write, and a settings screen that fires one every time it
 * mounts is a settings screen that writes to the database when somebody scrolls
 * past it. The resolved language is compared, not the preference: switching
 * from "English" to "follow this device" on an English phone changes nothing
 * the server can act on.
 */
export function localeUpdateFor(
  next: Language,
  storedLocale: string | null | undefined,
): Language | null {
  return next === storedLocale ? null : next;
}
