/**
 * Client-side validation for the two credential forms.
 *
 * The API is the authority — it refuses a short password and a taken email on
 * its own — but a round trip to be told "that is not an email address" is a
 * round trip too many, and a field-level message under the field that is wrong
 * is kinder than one banner above the form.
 *
 * Deliberately permissive: this checks the shapes a person *cannot* have meant,
 * never the shapes an email address is allowed to take. A validator that
 * outsmarts the RFC is a validator that locks somebody out of their own account.
 */

/** Matches `MIN_PASSWORD_LENGTH` in `apps/api/src/auth/auth.ts`. */
export const MIN_PASSWORD_LENGTH = 8;
/** Matches `NAME_MAX` in the API's profile schema. */
export const MAX_NAME_LENGTH = 40;
/** Long enough for any real address, short enough to refuse a paste of prose. */
export const MAX_EMAIL_LENGTH = 254;

/**
 * Field problems, as keys under `auth.validation.*`. Returning a key rather
 * than a sentence is what keeps this module free of i18next and therefore
 * testable on its own.
 */
export type CredentialProblem =
  | 'nameRequired'
  | 'nameTooLong'
  | 'emailRequired'
  | 'emailInvalid'
  | 'emailTooLong'
  | 'passwordRequired'
  | 'passwordTooShort';

/**
 * One `@`, something before it, and something with a dot after it. That is the
 * whole test: it catches a missing `@` and a trailing comma, and stays out of
 * the way of everything else.
 */
const EMAIL_SHAPE = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/;

export function normalizeEmail(value: string): string {
  return value.trim();
}

export function validateName(value: string): CredentialProblem | null {
  const name = value.trim();
  if (name.length === 0) return 'nameRequired';
  if (name.length > MAX_NAME_LENGTH) return 'nameTooLong';
  return null;
}

export function validateEmail(value: string): CredentialProblem | null {
  const email = normalizeEmail(value);
  if (email.length === 0) return 'emailRequired';
  if (email.length > MAX_EMAIL_LENGTH) return 'emailTooLong';
  if (!EMAIL_SHAPE.test(email)) return 'emailInvalid';
  return null;
}

/**
 * The password is never trimmed: leading and trailing spaces are part of it,
 * and a form that quietly removes them signs somebody in today and locks them
 * out from a password manager tomorrow.
 */
export function validatePassword(value: string): CredentialProblem | null {
  if (value.length === 0) return 'passwordRequired';
  if (value.length < MIN_PASSWORD_LENGTH) return 'passwordTooShort';
  return null;
}

export interface SignInValues {
  readonly email: string;
  readonly password: string;
}

export interface SignUpValues extends SignInValues {
  readonly name: string;
}

export interface SignInProblems {
  readonly email: CredentialProblem | null;
  readonly password: CredentialProblem | null;
}

export interface SignUpProblems extends SignInProblems {
  readonly name: CredentialProblem | null;
}

export function signInProblems(values: SignInValues): SignInProblems {
  return {
    email: validateEmail(values.email),
    // Sign-in only asks whether something was typed: the length rule belongs to
    // sign-up. Telling somebody their existing password is "too short" when it
    // predates the rule would be both wrong and insulting.
    password: values.password.length === 0 ? 'passwordRequired' : null,
  };
}

export function signUpProblems(values: SignUpValues): SignUpProblems {
  return {
    name: validateName(values.name),
    email: validateEmail(values.email),
    password: validatePassword(values.password),
  };
}

/**
 * Whether any field of a problem set has something wrong with it. Takes an
 * object of unknown shape rather than a union of the two sets above, so a third
 * form — a password change, say — needs nothing added here.
 */
export function hasProblem(problems: object): boolean {
  return Object.values(problems).some((problem) => problem !== null);
}
