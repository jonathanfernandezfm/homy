import type { en } from './locales/en';

/**
 * Makes `t('home.todayTitle')` a typed lookup and `t('home.todayTtile')` a
 * compile error. `en` is the source of truth for the key space; `es` is typed
 * against the same shape in `locales/es.ts`.
 */
declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'translation';
    resources: {
      translation: typeof en;
    };
    returnNull: false;
  }
}
