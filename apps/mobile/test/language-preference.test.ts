import { describe, expect, it } from 'vitest';
import {
  DEFAULT_LANGUAGE_PREFERENCE,
  effectiveLanguage,
  LANGUAGE_PREFERENCES,
  localeUpdateFor,
  parseLanguagePreference,
} from '../src/lib/i18n/language-preference';
import { resolveLanguage } from '../src/lib/i18n/languages';

describe('parseLanguagePreference', () => {
  it('accepts the three real choices', () => {
    expect(LANGUAGE_PREFERENCES).toEqual(['device', 'en', 'es']);
    for (const value of LANGUAGE_PREFERENCES) {
      expect(parseLanguagePreference(value)).toBe(value);
    }
  });

  it('falls back to following the device for anything it does not recognise', () => {
    // Nobody has chosen, an older build wrote something else, the store was
    // half-written: all the same answer, and it is the one a first run gets.
    for (const stored of [null, undefined, '', 'EN', 'fr', 'es-ES', 'device ']) {
      expect(parseLanguagePreference(stored)).toBe(DEFAULT_LANGUAGE_PREFERENCE);
    }
    expect(DEFAULT_LANGUAGE_PREFERENCE).toBe('device');
  });
});

describe('effectiveLanguage', () => {
  it('follows the device only for the device preference', () => {
    expect(effectiveLanguage('device', 'es')).toBe('es');
    expect(effectiveLanguage('device', 'en')).toBe('en');
  });

  it('pins the language when one was picked, whatever the device says', () => {
    expect(effectiveLanguage('en', 'es')).toBe('en');
    expect(effectiveLanguage('es', 'en')).toBe('es');
  });
});

describe('localeUpdateFor', () => {
  it('writes nothing when the server already holds that language', () => {
    expect(localeUpdateFor('es', 'es')).toBeNull();
  });

  it('writes when the server holds another one, or none at all', () => {
    expect(localeUpdateFor('es', 'en')).toBe('es');
    expect(localeUpdateFor('en', null)).toBe('en');
    expect(localeUpdateFor('en', undefined)).toBe('en');
  });

  it('switching to "follow the device" on a device already in that language writes nothing', () => {
    // The resolved language is what is compared, not the preference — the
    // server has no idea what a device is set to.
    expect(localeUpdateFor(effectiveLanguage('device', 'en'), 'en')).toBeNull();
  });
});

describe('resolveLanguage', () => {
  it('reads a locale tag down to the language Homy speaks', () => {
    expect(resolveLanguage('es-ES')).toBe('es');
    expect(resolveLanguage('es_419')).toBe('es');
    expect(resolveLanguage('en-GB')).toBe('en');
    expect(resolveLanguage('pt-BR')).toBe('en');
    expect(resolveLanguage(null)).toBe('en');
  });
});
