/**
 * Decodes a strict base64url string — url-safe alphabet, no padding, the form
 * both `web-push` and the Push API's `toJSON()` use — or returns `null` when it
 * is not one.
 *
 * Node's decoder is lenient: it skips characters it does not know and never
 * complains, so a key checked only by `Buffer.from(value, 'base64url').length`
 * would let `+`, `/` and stray junk through. The alphabet is checked here and
 * the byte length is left to the caller, because that length is what makes a
 * value a key at all: 87 characters is not the same claim as 65 bytes.
 */
export function decodeBase64Url(value: string): Buffer | null {
  if (!/^[A-Za-z0-9_-]+$/.test(value)) return null;
  // A lone trailing character carries fewer than 8 bits: not a valid encoding.
  if (value.length % 4 === 1) return null;
  return Buffer.from(value, 'base64url');
}

/** An uncompressed P-256 point: `0x04`, then 32 bytes of x and 32 of y. */
const P256_PUBLIC_KEY_BYTES = 65;
const UNCOMPRESSED_POINT = 0x04;

/**
 * Whether `value` is a base64url P-256 public key in the one form Web Push
 * uses on both ends: the VAPID key this server signs with, and the `p256dh`
 * key a browser encrypts to.
 */
export function isP256PublicKey(value: string): boolean {
  const bytes = decodeBase64Url(value);
  return bytes?.length === P256_PUBLIC_KEY_BYTES && bytes[0] === UNCOMPRESSED_POINT;
}
