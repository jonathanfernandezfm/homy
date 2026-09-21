import { describe, expect, it } from 'vitest';
import {
  hasProblem,
  MAX_EMAIL_LENGTH,
  MAX_NAME_LENGTH,
  MIN_PASSWORD_LENGTH,
  normalizeEmail,
  signInProblems,
  signUpProblems,
  validateEmail,
  validateName,
  validatePassword,
} from '../src/features/auth/credentials';

describe('validateEmail', () => {
  it('accepts the shapes a real address takes', () => {
    for (const email of [
      'ana@hofy.test',
      'ana.ruiz+chores@mail.example.co.uk',
      "o'brien@example.org",
      'ana_ruiz@sub.domain.example',
    ]) {
      expect(validateEmail(email)).toBeNull();
    }
  });

  it('forgives the whitespace a keyboard adds', () => {
    expect(validateEmail('  ana@hofy.test ')).toBeNull();
    expect(normalizeEmail('  ana@hofy.test ')).toBe('ana@hofy.test');
  });

  it('refuses what cannot have been meant', () => {
    expect(validateEmail('')).toBe('emailRequired');
    expect(validateEmail('   ')).toBe('emailRequired');
    expect(validateEmail('ana')).toBe('emailInvalid');
    expect(validateEmail('ana@hofy')).toBe('emailInvalid');
    expect(validateEmail('ana@@hofy.test')).toBe('emailInvalid');
    expect(validateEmail('ana hofy@test.org')).toBe('emailInvalid');
    expect(validateEmail('ana@hofy.test.')).toBe('emailInvalid');
    expect(validateEmail('@hofy.test')).toBe('emailInvalid');
  });

  it('refuses a paste of prose before it refuses its shape', () => {
    expect(validateEmail(`${'a'.repeat(MAX_EMAIL_LENGTH)}@hofy.test`)).toBe('emailTooLong');
  });
});

describe('validatePassword', () => {
  it('asks only for something, then for enough of it', () => {
    expect(validatePassword('')).toBe('passwordRequired');
    expect(validatePassword('short')).toBe('passwordTooShort');
    expect(validatePassword('a'.repeat(MIN_PASSWORD_LENGTH))).toBeNull();
  });

  it('counts spaces as characters, because the server does', () => {
    // Trimming a password signs somebody in today and locks them out tomorrow.
    expect(validatePassword('  '.repeat(MIN_PASSWORD_LENGTH))).toBeNull();
    expect(validatePassword(' pass ')).toBe('passwordTooShort');
  });
});

describe('validateName', () => {
  it('wants a name, not an empty field', () => {
    expect(validateName('')).toBe('nameRequired');
    expect(validateName('   ')).toBe('nameRequired');
    expect(validateName('Ana')).toBeNull();
  });

  it("holds the API's length limit", () => {
    expect(validateName('a'.repeat(MAX_NAME_LENGTH))).toBeNull();
    expect(validateName('a'.repeat(MAX_NAME_LENGTH + 1))).toBe('nameTooLong');
    // Trailing spaces are not length.
    expect(validateName(`${'a'.repeat(MAX_NAME_LENGTH)}    `)).toBeNull();
  });
});

describe('signInProblems', () => {
  it('never calls an existing password too short', () => {
    // The length rule arrived with this build; an account older than it must
    // still be able to sign in, and the server is the authority anyway.
    expect(signInProblems({ email: 'ana@hofy.test', password: 'old' })).toEqual({
      email: null,
      password: null,
    });
  });

  it('still asks for both fields', () => {
    expect(signInProblems({ email: '', password: '' })).toEqual({
      email: 'emailRequired',
      password: 'passwordRequired',
    });
  });
});

describe('signUpProblems', () => {
  it('reports every field at once, so nothing is discovered twice', () => {
    expect(signUpProblems({ name: '', email: 'nope', password: 'x' })).toEqual({
      name: 'nameRequired',
      email: 'emailInvalid',
      password: 'passwordTooShort',
    });
  });

  it('passes a complete form', () => {
    const problems = signUpProblems({
      name: 'Ana',
      email: 'ana@hofy.test',
      password: 'chore-points',
    });
    expect(problems).toEqual({ name: null, email: null, password: null });
    expect(hasProblem(problems)).toBe(false);
  });
});

describe('hasProblem', () => {
  it('is true when anything at all is wrong', () => {
    expect(hasProblem({ email: null, password: 'passwordRequired' })).toBe(true);
    expect(hasProblem({ email: null, password: null })).toBe(false);
  });
});
