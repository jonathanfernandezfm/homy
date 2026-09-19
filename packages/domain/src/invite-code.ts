/** No `I`, `L`, `O`, `0` or `1`: codes get read aloud and typed by hand. */
export const INVITE_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const INVITE_CODE_LENGTH = 6;

/** Whitespace plus every dash a keyboard or an autocorrect might produce. */
const DECORATION = /[\s\-‐-―]/g;

/**
 * @param random Returns a float in `[0, 1)`; inject `Math.random` in production
 *   and a deterministic sequence in tests.
 */
export function generateInviteCode(random: () => number): string {
  let code = '';
  for (let index = 0; index < INVITE_CODE_LENGTH; index += 1) {
    const position = Math.min(
      INVITE_CODE_ALPHABET.length - 1,
      Math.max(0, Math.floor(random() * INVITE_CODE_ALPHABET.length)),
    );
    code += INVITE_CODE_ALPHABET.charAt(position);
  }
  return code;
}

/** Cleans up a code typed or pasted by a human; `null` when it cannot be one. */
export function normalizeInviteCode(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  const normalized = input.replace(DECORATION, '').toUpperCase();
  if (normalized.length !== INVITE_CODE_LENGTH) return null;
  for (const character of normalized) {
    if (!INVITE_CODE_ALPHABET.includes(character)) return null;
  }
  return normalized;
}

export function isInviteCode(value: unknown): value is string {
  return typeof value === 'string' && normalizeInviteCode(value) === value;
}
