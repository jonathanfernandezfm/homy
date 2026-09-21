/**
 * Which languages Hofy speaks, and how a locale tag is read into one.
 *
 * Kept apart from `index.ts` on purpose: that file starts i18next and reads the
 * device through `expo-localization`, both of which need a real runtime. This
 * one is nothing but data and a string comparison, so everything built on it —
 * the language preference, the locale sent to the API — stays testable off a
 * device.
 */

export const SUPPORTED_LANGUAGES = ['en', 'es'] as const;
export type Language = (typeof SUPPORTED_LANGUAGES)[number];

export const FALLBACK_LANGUAGE: Language = 'en';

/** `es-ES`, `es_419` and `es` are all Spanish; anything else reads English. */
export function resolveLanguage(tag: string | null | undefined): Language {
  const base = (tag ?? '').toLowerCase().split(/[-_]/)[0] ?? '';
  return SUPPORTED_LANGUAGES.find((known) => known === base) ?? FALLBACK_LANGUAGE;
}
