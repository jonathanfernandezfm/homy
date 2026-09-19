import type { TFunction } from 'i18next';
import { en } from './locales/en';

/**
 * A procedure's stable `reason` (spec §4) turned into a sentence.
 *
 * The convention is `reasonOf(error)` → `t('error.<reason>')`, and this is the
 * one place that does it, for one reason: a reason the copy does not know about
 * must never reach the screen as `error.chore_frobnicated`. An unknown reason —
 * a newer server, a crash with no reason at all — falls back to the generic
 * apology, which is the truth as far as the reader is concerned.
 *
 * Takes the reason rather than the error so it stays free of the tRPC client and
 * can be tested with nothing but a fake `t`.
 */

type ErrorKey = keyof typeof en.error;

function isErrorKey(value: string): value is ErrorKey {
  return Object.hasOwn(en.error, value);
}

export function errorMessageForReason(t: TFunction, reason: string | null): string {
  return reason !== null && isErrorKey(reason) ? t(`error.${reason}`) : t('error.generic');
}
