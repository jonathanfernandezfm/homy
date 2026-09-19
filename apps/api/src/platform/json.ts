/**
 * JSON with object keys in a fixed order. Needed because a `jsonb` column hands
 * back its keys in Postgres' own order, which rarely matches the order the zod
 * schema produced — so plain `JSON.stringify` would call equal values different.
 */
function stableJson(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value) ?? 'null';
  if (Array.isArray(value)) return `[${value.map(stableJson).join(',')}]`;
  const entries = Object.entries(value as Record<string, unknown>).sort(([a], [b]) =>
    a < b ? -1 : 1,
  );
  return `{${entries.map(([key, item]) => `${JSON.stringify(key)}:${stableJson(item)}`).join(',')}}`;
}

/** Deep equality for the plain data the domain stores in `jsonb` columns. */
export function sameJson(a: unknown, b: unknown): boolean {
  return stableJson(a) === stableJson(b);
}
