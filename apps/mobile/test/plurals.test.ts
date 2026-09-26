import i18next, { type i18n } from 'i18next';
import { beforeAll, describe, expect, it } from 'vitest';
import { en } from '../src/lib/i18n/locales/en';
import { es } from '../src/lib/i18n/locales/es';

/**
 * The counted sentences, rendered at 0, 1 and 2 in both languages.
 *
 * A key with only a plural form reads "1 chores logged" and "1 días con algo
 * hecho" — small, constant wrongness in the two screens people look at most.
 * A typecheck cannot see it (the key still resolves) and a label test that
 * stubs `t` cannot either, so this one renders the real resources.
 *
 * `lib/i18n/index.ts` is not imported: it reaches for `expo-localization` to
 * find the device language, which does not exist under Node. The options below
 * mirror the ones it initialises i18next with, minus that lookup.
 *
 * Note for a device: i18next asks `Intl.PluralRules` which category a count
 * falls in, and falls back to `count === 1 ? 'one' : 'other'` when the runtime
 * has no `Intl.PluralRules` at all — which is exactly the English and Spanish
 * rule, so these sentences survive a Hermes build with a partial Intl.
 */

let t: i18n['t'];
let instance: i18n;

beforeAll(async () => {
  instance = i18next.createInstance();
  await instance.init({
    resources: { en: { translation: en }, es: { translation: es } },
    lng: 'en',
    fallbackLng: 'en',
    defaultNS: 'translation',
    interpolation: { escapeValue: false },
    returnNull: false,
  });
  t = instance.t;
});

/** Every counted sentence that reads differently at one, and where it appears. */
const COUNTED = [
  'onboarding.pickChoresCount',
  'home.overdueCount',
  'activity.kudosCount',
  'stats.memberLogs',
  'stats.memberPasses',
  'stats.streakEntry',
  'stats.totalLogs',
  'stats.totalPoints',
  'stats.activeDays',
  'points.earnedLabel',
  'points.spentLabel',
  'stickers.selectedCount',
  'planDay.submit',
] as const;

async function inLanguage(language: 'en' | 'es'): Promise<void> {
  await instance.changeLanguage(language);
}

describe('counted sentences in English', () => {
  beforeAll(async () => {
    await inLanguage('en');
  });

  it('says the singular at one and the plural at zero and two', () => {
    expect(t('stats.totalLogs', { count: 0 })).toBe('0 chores logged');
    expect(t('stats.totalLogs', { count: 1 })).toBe('1 chore logged');
    expect(t('stats.totalLogs', { count: 2 })).toBe('2 chores logged');

    expect(t('stats.activeDays', { count: 0 })).toBe('0 days with something on them');
    expect(t('stats.activeDays', { count: 1 })).toBe('1 day with something on it');
    expect(t('stats.activeDays', { count: 2 })).toBe('2 days with something on them');

    expect(t('stats.totalPoints', { count: 1 })).toBe('1 point earned');
    expect(t('stats.totalPoints', { count: 2 })).toBe('2 points earned');

    expect(t('points.earnedLabel', { count: 1 })).toBe('1 point in');
    expect(t('points.spentLabel', { count: 1 })).toBe('1 point out');
    expect(t('points.earnedLabel', { count: 30 })).toBe('30 points in');
  });
});

describe('counted sentences in Spanish', () => {
  beforeAll(async () => {
    await inLanguage('es');
  });

  it('agrees in number at one, and stays plural at zero and two', () => {
    expect(t('stats.totalLogs', { count: 0 })).toBe('0 tareas registradas');
    expect(t('stats.totalLogs', { count: 1 })).toBe('1 tarea registrada');
    expect(t('stats.totalLogs', { count: 2 })).toBe('2 tareas registradas');

    expect(t('stats.activeDays', { count: 1 })).toBe('1 día con algo hecho');
    expect(t('stats.activeDays', { count: 2 })).toBe('2 días con algo hecho');

    // The ones English hides: "chosen" and "said thanks" do not move, the
    // Spanish participle and verb do.
    expect(t('onboarding.pickChoresCount', { count: 1 })).toBe('1 elegida');
    expect(t('onboarding.pickChoresCount', { count: 2 })).toBe('2 elegidas');
    expect(t('activity.kudosCount', { count: 1 })).toBe('1 ha dado las gracias');
    expect(t('activity.kudosCount', { count: 3 })).toBe('3 han dado las gracias');
    expect(t('home.overdueCount', { count: 1 })).toBe('1 lleva esperando');
    expect(t('home.overdueCount', { count: 2 })).toBe('2 llevan esperando');
    expect(t('stats.streakEntry', { count: 1 })).toBe('1 seguida');
    expect(t('stats.memberLogs', { count: 1 })).toBe('1 registrada');
    expect(t('stats.memberPasses', { count: 1 })).toBe('1 pasada');
    expect(t('stickers.selectedCount', { count: 1 })).toBe('1 elegida');
    expect(t('points.earnedLabel', { count: 1 })).toBe('1 punto a favor');
    expect(t('points.spentLabel', { count: 1 })).toBe('1 punto gastado');
    expect(t('planDay.submit', { count: 1 })).toBe('Apuntar 1 tarea');
    expect(t('planDay.submit', { count: 3 })).toBe('Apuntar 3 tareas');
  });
});

describe('every counted sentence', () => {
  it('resolves to a real sentence in both languages, at 0, 1 and 2', () => {
    for (const language of ['en', 'es'] as const) {
      const translate = instance.getFixedT(language);
      for (const key of COUNTED) {
        for (const count of [0, 1, 2]) {
          const rendered = translate(key, { count });
          // A missing plural form comes back as the key itself; an
          // un-interpolated one still carries the braces.
          expect(rendered, `${language} ${key} @${count}`).not.toBe(key);
          expect(rendered, `${language} ${key} @${count}`).toContain(String(count));
          expect(rendered, `${language} ${key} @${count}`).not.toContain('{{');
        }
      }
    }
  });

  it('is a pair in both files, so neither language can drift', () => {
    // `es` is typed against `en`, which catches a missing key at compile time;
    // this catches the other half — a pair added to one file only in a future
    // edit would still typecheck if both halves were optional.
    const flat = (value: unknown, prefix = ''): string[] =>
      typeof value === 'string'
        ? [prefix]
        : Object.entries(value as Record<string, unknown>).flatMap(([key, child]) =>
            flat(child, prefix === '' ? key : `${prefix}.${key}`),
          );

    const englishKeys = flat(en).filter((key) => key.endsWith('_one') || key.endsWith('_other'));
    const spanishKeys = flat(es).filter((key) => key.endsWith('_one') || key.endsWith('_other'));

    expect(englishKeys.sort()).toEqual(spanishKeys.sort());
    for (const key of englishKeys.filter((entry) => entry.endsWith('_one'))) {
      expect(englishKeys).toContain(key.replace(/_one$/, '_other'));
    }
    expect(englishKeys).toHaveLength(COUNTED.length * 2);
  });
});
