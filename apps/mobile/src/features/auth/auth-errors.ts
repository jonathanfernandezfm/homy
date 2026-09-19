/**
 * better-auth failures, translated into the handful of things a person can
 * actually do something about.
 *
 * tRPC procedures carry a `reason` and go through `reasonOf(error)` →
 * `t('error.<reason>')`. `/api/auth/*` is not tRPC: it answers with an HTTP
 * status and one of better-auth's own `code` strings, so it needs its own map —
 * the same idea, a different vocabulary (keys under `auth.errors.*`).
 */

export type AuthErrorKey =
  | 'invalidCredentials'
  | 'emailTaken'
  | 'invalidEmail'
  | 'passwordTooShort'
  | 'passwordTooLong'
  | 'rateLimited'
  | 'unreachable'
  | 'generic';

const TOO_MANY_REQUESTS = 429;

/**
 * Codes worth their own sentence. Everything else — a failed insert, a broken
 * verification row — is a server problem the reader cannot act on, and is left
 * to `generic` rather than leaked as an identifier.
 */
const BY_CODE: Readonly<Record<string, AuthErrorKey>> = {
  INVALID_EMAIL_OR_PASSWORD: 'invalidCredentials',
  // A sign-in for an address with no account. better-auth does not send this for
  // email+password (it answers `INVALID_EMAIL_OR_PASSWORD`, which is the right
  // answer — it gives no hint about who has an account here), but a plugin or a
  // later version might, and "check your details" is still the honest reply.
  USER_NOT_FOUND: 'invalidCredentials',
  CREDENTIAL_ACCOUNT_NOT_FOUND: 'invalidCredentials',
  USER_ALREADY_EXISTS: 'emailTaken',
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: 'emailTaken',
  INVALID_EMAIL: 'invalidEmail',
  PASSWORD_TOO_SHORT: 'passwordTooShort',
  PASSWORD_TOO_LONG: 'passwordTooLong',
};

/** The shape of `{ error }` from any `authClient` call, read defensively. */
interface AuthFailureLike {
  readonly code?: unknown;
  readonly status?: unknown;
  readonly message?: unknown;
}

/**
 * `null` when a call failed before it ever reached the server: a thrown
 * `TypeError: Failed to fetch`, an aborted request, an API host that does not
 * resolve. Those are the `unreachable` case, and they are the reason this
 * function accepts `unknown` rather than better-auth's error type.
 */
export function authErrorKey(failure: unknown): AuthErrorKey {
  if (failure === null || failure === undefined) return 'unreachable';
  if (typeof failure !== 'object') return 'generic';

  const { code, status } = failure as AuthFailureLike;
  if (typeof code === 'string') {
    const mapped = BY_CODE[code];
    if (mapped !== undefined) return mapped;
  }

  // The limiter answers before any handler runs, so it carries a status and
  // often no code at all (spec §7: sign-in and sign-up are the narrow doors).
  if (status === TOO_MANY_REQUESTS) return 'rateLimited';
  // `status: 0` is how a fetch that never completed surfaces through
  // better-fetch; a thrown network error has no status at all.
  if (status === 0 || status === undefined) return 'unreachable';

  return 'generic';
}
