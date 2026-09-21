import { catalogChore, catalogNameKey } from '@hofy/domain';
import type { TFunction } from 'i18next';
import { en } from './locales/en';

/**
 * The API stores a catalog chore's *key* in `chore.name` — literally the string
 * `chore.wash-dishes` — so that one household reads its chores in each member's
 * own language (spec §3.1). A chore somebody typed themselves is their words
 * and is rendered untouched.
 *
 * Every screen that prints a chore name goes through here. There is no
 * fallback-to-the-key path that reaches the screen: an unknown `chore.*` name
 * renders the bare key, which is loud enough to be noticed in review and still
 * better than an empty row.
 */

const PREFIX = 'chore.';

type ChoreKey = keyof typeof en.chore;

function isCatalogTranslationKey(value: string): value is `chore.${ChoreKey}` {
  if (!value.startsWith(PREFIX)) return false;
  const key = value.slice(PREFIX.length);
  // The domain catalog is the authority on which keys exist; `en.chore` is
  // asserted against it by the gallery and, eventually, by a translator.
  return catalogChore(key) !== null && key in en.chore;
}

export function translateChoreName(t: TFunction, storedName: string): string {
  return isCatalogTranslationKey(storedName) ? t(storedName) : storedName;
}

/** The translated name of a catalog entry, given its key rather than a chore. */
export function translateCatalogKey(t: TFunction, catalogKey: string): string {
  return translateChoreName(t, catalogNameKey(catalogKey));
}
