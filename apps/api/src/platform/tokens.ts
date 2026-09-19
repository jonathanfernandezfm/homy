import { randomBytes } from 'node:crypto';

/** 18 bytes → 144 bits of entropy in 24 url-safe characters. */
const TOKEN_BYTES = 18;

/** Source of unguessable public identifiers, currently chore QR tokens. */
export interface TokenGenerator {
  next(): string;
}

export const cryptoTokens: TokenGenerator = {
  next: () => randomBytes(TOKEN_BYTES).toString('base64url'),
};

const FAKE_TOKEN_DIGITS = 12;

/** Predictable tokens that still satisfy the domain's QR token format. */
export function createFakeTokens(prefix = 'qrtoken'): TokenGenerator {
  let counter = 0;
  return {
    next: () => {
      counter += 1;
      return `${prefix}${String(counter).padStart(FAKE_TOKEN_DIGITS, '0')}`;
    },
  };
}
