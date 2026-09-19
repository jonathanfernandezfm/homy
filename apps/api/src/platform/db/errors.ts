const UNIQUE_VIOLATION = '23505';

function sqlStateOf(error: unknown): string | null {
  let current: unknown = error;
  for (let depth = 0; depth < 5 && current !== null && typeof current === 'object'; depth += 1) {
    const code = (current as { code?: unknown }).code;
    if (typeof code === 'string') return code;
    current = (current as { cause?: unknown }).cause ?? null;
  }
  return null;
}

/**
 * True for a Postgres unique-constraint failure, whichever driver raised it.
 * Used to retry generated invite codes instead of pre-checking them, which
 * would still race between two concurrent household creations.
 */
export function isUniqueViolation(error: unknown): boolean {
  return sqlStateOf(error) === UNIQUE_VIOLATION;
}
