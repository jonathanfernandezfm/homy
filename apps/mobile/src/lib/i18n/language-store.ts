import { readValue, writeValue } from '../storage';
import { deviceLanguage, setLanguage } from './index';
import {
  effectiveLanguage,
  type LanguagePreference,
  parseLanguagePreference,
} from './language-preference';

/**
 * Where the language preference is kept, and when it is applied.
 *
 * Separate from `language-preference.ts` because that file is pure — it is the
 * *rule* — and this one touches the store and i18next. Only this half needs a
 * device; the rule is tested without one.
 */

/**
 * Applies whatever was chosen last, once per launch.
 *
 * `initI18n` starts on the device's language, because that is the only answer
 * available synchronously and the first frame has to have words in it. The
 * stored preference arrives a moment later, and when it differs i18next swaps
 * the language under a tree that re-renders on it. On a phone already set to
 * that language — most of them — nothing changes and nothing flashes.
 */
export async function applyStoredLanguage(): Promise<void> {
  const preference = parseLanguagePreference(await readValue('language'));
  setLanguage(effectiveLanguage(preference, deviceLanguage()));
}

/** Remembers the choice. Losing it means following the device, not a crash. */
export async function persistLanguagePreference(preference: LanguagePreference): Promise<void> {
  await writeValue('language', preference);
}

/** The stored preference, for a screen that has to draw which chip is on. */
export async function readLanguagePreference(): Promise<LanguagePreference> {
  return parseLanguagePreference(await readValue('language'));
}
