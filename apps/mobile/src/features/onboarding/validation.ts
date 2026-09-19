import { normalizeInviteCode } from '@homy/domain';

/**
 * The two things onboarding asks somebody to type, checked before a request is
 * made.
 *
 * The invite code is the one that matters: the API counts every wrong guess
 * against three rate-limit buckets (spec §9), so a code that cannot possibly be
 * one — six characters, an `O` where a zero was meant — must never be spent as
 * an attempt. The API stays the authority on whether a well-formed code opens
 * anything.
 */

/**
 * How many characters the invite-code field accepts. Comfortably more than the
 * eight a code has: `maxLength` truncates *before* the value reaches the field,
 * so a limit tighter than the decorated forms people actually paste
 * (`ABCD - EFGH`, `abcd efgh`) silently eats the last characters and turns a
 * good code into a malformed one. `normalizeInviteCode` decides validity.
 */
export const INVITE_CODE_INPUT_MAX = 16;

/** Matches `displayNameSchema` in `@homy/domain`'s `householdInputSchema`. */
export const MAX_HOUSEHOLD_NAME_LENGTH = 40;

export function householdNameProblem(value: string): 'required' | null {
  return value.trim().length === 0 ? 'required' : null;
}

/**
 * `null` and the normalized code, or `'malformed'`. Case, spaces and every kind
 * of dash are forgiven here exactly as `normalizeInviteCode` forgives them, so
 * what the screen accepts and what the server accepts cannot drift.
 */
export function inviteCodeProblem(value: string): 'malformed' | null {
  return normalizeInviteCode(value) === null ? 'malformed' : null;
}

/** The code as the API wants it, or `null` when it is not one. */
export function normalizedInviteCode(value: string): string | null {
  return normalizeInviteCode(value);
}
