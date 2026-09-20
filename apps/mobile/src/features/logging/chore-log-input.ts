import { isPathSafeId } from '../../lib/deep-links';

/**
 * What the `/log/[choreId]` route has to read from outside the app.
 *
 * The same discipline as `features/scan/scan-input.ts`, and for the same reason:
 * the operating system, `+native-intent` and this screen must not disagree about
 * what a valid link is. `+native-intent` has already applied `parseChoreLogLink`
 * to anything that came from the OS — but on the web build this is a URL
 * somebody can type, and a route is reachable without ever passing through that
 * door, so the rule is applied again here rather than assumed.
 */

export type ChoreLogReading =
  | { readonly kind: 'chore'; readonly choreId: string; readonly source: 'widget' }
  | { readonly kind: 'invalid' };

/**
 * Unlike a sticker, an unrecognised `source` is **not** softened to `link`
 * here. A sticker exists in the world — printed, photographed, retyped — so a
 * link of unknown origin is still a real sticker and is attributed humbly. This
 * shape exists nowhere but in a widget tile and an app-icon shortcut, both of
 * which this app wrote itself, so anything else is not a quieter version of the
 * same thing: it is a link nobody in this build authored.
 */
export function readChoreLogTarget(params: {
  readonly choreId?: string | string[];
  readonly source?: string | string[];
}): ChoreLogReading {
  const choreId = firstOf(params.choreId);
  if (!isPathSafeId(choreId)) return { kind: 'invalid' };
  if (firstOf(params.source) !== 'widget') return { kind: 'invalid' };
  return { kind: 'chore', choreId, source: 'widget' };
}

/** expo-router hands a repeated query parameter over as an array. */
function firstOf(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}
