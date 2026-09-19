import type { TFunction } from 'i18next';
import type { AuthErrorKey } from './auth-errors';
import { type CredentialProblem, MAX_NAME_LENGTH, MIN_PASSWORD_LENGTH } from './credentials';

/**
 * The seam between the two pure modules above and the screens: a problem key or
 * an error key becomes a sentence in the reader's language, with the numbers the
 * copy needs interpolated from the same constants the validators use.
 *
 * Kept apart from the containers so the mapping can be tested with a fake `t`,
 * and so a new rule cannot be added without a message.
 */

/** Problems whose copy names a limit. Everything else interpolates nothing. */
const COUNTS: Partial<Readonly<Record<CredentialProblem, number>>> = {
  nameTooLong: MAX_NAME_LENGTH,
  passwordTooShort: MIN_PASSWORD_LENGTH,
};

export function problemMessage(t: TFunction, problem: CredentialProblem | null): string | null {
  if (problem === null) return null;
  return t(`auth.validation.${problem}`, { count: COUNTS[problem] ?? 0 });
}

export function authFailureMessage(t: TFunction, key: AuthErrorKey | null): string | null {
  return key === null ? null : t(`auth.errors.${key}`);
}
