/** No `I`, `L`, `O`, `0` or `1`: codes get read aloud and typed by hand. */
export const INVITE_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
/**
 * Eight characters over a 31-character alphabet ≈ 8.5e11 codes, so guessing one
 * stays hopeless even for an attacker who can make many attempts per minute.
 */
export const INVITE_CODE_LENGTH = 8;
/** Where the display form breaks the code into two halves: `XXXX-XXXX`. */
const GROUP_LENGTH = 4;

/** Whitespace plus every dash a keyboard or an autocorrect might produce. */
const DECORATION = /[\s\-‐-―]/g;

/**
 * A uniform random index in `[0, exclusiveMax)`. Production injects
 * `crypto.randomInt`, which is unbiased and unpredictable; tests inject a
 * scripted sequence. A float source is deliberately *not* accepted: invite
 * codes are a credential, and `Math.random` must never be able to produce one.
 */
export type RandomIndex = (exclusiveMax: number) => number;

export function generateInviteCode(randomIndex: RandomIndex): string {
  let code = '';
  for (let index = 0; index < INVITE_CODE_LENGTH; index += 1) {
    const drawn = randomIndex(INVITE_CODE_ALPHABET.length);
    // A source that strays outside the range would otherwise silently shorten
    // the code, which is worse than a slightly skewed character.
    const position = Math.min(INVITE_CODE_ALPHABET.length - 1, Math.max(0, Math.floor(drawn)));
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

/**
 * The display form, `XXXX-XXXX`: eight characters in a row are hard to read
 * aloud. Anything that is not a code is handed back untouched, so a screen
 * rendering user input never blows up.
 */
export function formatInviteCode(input: string): string {
  const code = normalizeInviteCode(input);
  if (code === null) return input;
  return `${code.slice(0, GROUP_LENGTH)}-${code.slice(GROUP_LENGTH)}`;
}

export function isInviteCode(value: unknown): value is string {
  return typeof value === 'string' && normalizeInviteCode(value) === value;
}
