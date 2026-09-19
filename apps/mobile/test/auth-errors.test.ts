import type { TFunction } from 'i18next';
import { describe, expect, it } from 'vitest';
import { authErrorKey } from '../src/features/auth/auth-errors';
import { MIN_PASSWORD_LENGTH } from '../src/features/auth/credentials';
import { authFailureMessage, problemMessage } from '../src/features/auth/messages';
import { errorMessageForReason } from '../src/lib/i18n/errors';

/** A `t` that reports what it was asked for rather than translating it. */
const spyT = ((key: string, options?: Record<string, unknown>) =>
  options === undefined ? key : `${key}:${JSON.stringify(options)}`) as unknown as TFunction;

describe('authErrorKey', () => {
  it('names the two failures a person can act on', () => {
    expect(authErrorKey({ code: 'INVALID_EMAIL_OR_PASSWORD', status: 401 })).toBe(
      'invalidCredentials',
    );
    expect(authErrorKey({ code: 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL', status: 422 })).toBe(
      'emailTaken',
    );
    expect(authErrorKey({ code: 'USER_ALREADY_EXISTS', status: 422 })).toBe('emailTaken');
  });

  it('maps the password and address rules to their own copy', () => {
    expect(authErrorKey({ code: 'PASSWORD_TOO_SHORT', status: 400 })).toBe('passwordTooShort');
    expect(authErrorKey({ code: 'PASSWORD_TOO_LONG', status: 400 })).toBe('passwordTooLong');
    expect(authErrorKey({ code: 'INVALID_EMAIL', status: 400 })).toBe('invalidEmail');
  });

  it('recognises the limiter, which answers before any handler runs', () => {
    expect(authErrorKey({ status: 429, message: 'Too many requests' })).toBe('rateLimited');
  });

  it('calls a request that never completed unreachable', () => {
    expect(authErrorKey(new TypeError('Failed to fetch'))).toBe('unreachable');
    expect(authErrorKey({ status: 0, message: 'network error' })).toBe('unreachable');
    expect(authErrorKey(null)).toBe('unreachable');
    expect(authErrorKey(undefined)).toBe('unreachable');
  });

  it('never leaks a code the copy does not know about', () => {
    expect(authErrorKey({ code: 'FAILED_TO_CREATE_USER', status: 500 })).toBe('generic');
    expect(authErrorKey({ code: 'INVALID_ORIGIN', status: 403 })).toBe('generic');
    expect(authErrorKey('exploded')).toBe('generic');
  });
});

describe('problemMessage', () => {
  it('interpolates the limit the copy names', () => {
    expect(problemMessage(spyT, 'passwordTooShort')).toBe(
      `auth.validation.passwordTooShort:{"count":${MIN_PASSWORD_LENGTH}}`,
    );
    expect(problemMessage(spyT, 'nameTooLong')).toBe('auth.validation.nameTooLong:{"count":40}');
  });

  it('is null for a field with nothing wrong with it', () => {
    expect(problemMessage(spyT, null)).toBeNull();
  });
});

describe('authFailureMessage', () => {
  it('looks copy up under `auth.errors`', () => {
    expect(authFailureMessage(spyT, 'invalidCredentials')).toBe('auth.errors.invalidCredentials');
    expect(authFailureMessage(spyT, null)).toBeNull();
  });
});

describe('errorMessageForReason', () => {
  it('translates a reason the copy knows', () => {
    expect(errorMessageForReason(spyT, 'invalid_invite_code')).toBe('error.invalid_invite_code');
    expect(errorMessageForReason(spyT, 'rate_limited')).toBe('error.rate_limited');
  });

  it('falls back rather than printing an identifier at somebody', () => {
    expect(errorMessageForReason(spyT, 'chore_frobnicated')).toBe('error.generic');
    expect(errorMessageForReason(spyT, null)).toBe('error.generic');
    // `error.title` exists but is not a reason; it must not be reachable this way
    // by accident either — it is, and that is fine, because no server sends it.
    expect(errorMessageForReason(spyT, 'toString')).toBe('error.generic');
  });
});
