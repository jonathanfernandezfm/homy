import * as Localization from 'expo-localization';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { en, type Translation } from './locales/en';
import { es } from './locales/es';

/**
 * The two languages the MVP speaks (spec §1, item 15). The API speaks the same
 * two and resolves them the same way, so a push notification and the screen it
 * opens never disagree about which language the reader wanted.
 */
export const SUPPORTED_LANGUAGES = ['en', 'es'] as const;
export type Language = (typeof SUPPORTED_LANGUAGES)[number];

export const FALLBACK_LANGUAGE: Language = 'en';

/** `es-ES`, `es_419` and `es` are all Spanish; anything else reads English. */
export function resolveLanguage(tag: string | null | undefined): Language {
  const base = (tag ?? '').toLowerCase().split(/[-_]/)[0] ?? '';
  return SUPPORTED_LANGUAGES.find((known) => known === base) ?? FALLBACK_LANGUAGE;
}

/** The first of the device's preferred languages that Homy actually speaks. */
export function deviceLanguage(): Language {
  for (const locale of Localization.getLocales()) {
    const candidate = locale.languageCode ?? locale.languageTag;
    const base = (candidate ?? '').toLowerCase().split(/[-_]/)[0];
    const match = SUPPORTED_LANGUAGES.find((known) => known === base);
    if (match !== undefined) return match;
  }
  return FALLBACK_LANGUAGE;
}

export const resources = {
  en: { translation: en },
  es: { translation: es },
} as const;

let started = false;

/**
 * Idempotent: Fast Refresh re-runs module bodies, and initialising i18next
 * twice drops the language the user already picked.
 */
export function initI18n(): typeof i18n {
  if (!started) {
    started = true;
    void i18n.use(initReactI18next).init({
      resources,
      lng: deviceLanguage(),
      fallbackLng: FALLBACK_LANGUAGE,
      defaultNS: 'translation',
      // React already escapes everything it renders.
      interpolation: { escapeValue: false },
      returnNull: false,
    });
  }
  return i18n;
}

export function setLanguage(language: Language): void {
  void i18n.changeLanguage(language);
}

export type { Translation };
export { i18n };
