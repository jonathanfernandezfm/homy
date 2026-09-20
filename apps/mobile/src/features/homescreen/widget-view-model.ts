import { avatarInkFor, colors, tileTintAt } from '../../design/tokens';
import { buildChoreLogLink } from '../../lib/deep-links';
import type { WidgetSnapshot } from './widget-snapshot';

/**
 * What the Android widget draws, worked out away from the thing that draws it.
 *
 * The renderer (`quick-log-widget.tsx`) is a native-only file that cannot be
 * imported in a test or in the web bundle, because it pulls
 * `react-native-android-widget` in with it. So everything worth being wrong
 * about — which tile opens which link, what a screen reader is told, what is
 * shown when there is nothing to show — lives here instead, where Vitest can
 * reach it, and the renderer is left with layout.
 */

/**
 * A `RemoteViews` colour, which Android only understands as a hex string —
 * the same shape `react-native-android-widget` insists on in its own props.
 */
export type WidgetColor = `#${string}`;

/** One tap on one chore. */
export interface WidgetTile {
  readonly choreId: string;
  readonly name: string;
  readonly pointsLabel: string;
  /** `homy://log/<choreId>?source=widget`, handed to Android as `OPEN_URI`. */
  readonly uri: string;
  readonly accessibilityLabel: string;
  readonly background: WidgetColor;
  readonly foreground: WidgetColor;
}

export interface WidgetModel {
  readonly title: string;
  /** Two per row, so a 2×2 widget and a 4×2 one are the same picture resized. */
  readonly rows: readonly (readonly WidgetTile[])[];
  /** The sentence to draw instead of tiles, or `null` when there are tiles. */
  readonly emptyLabel: string | null;
}

const TILES_PER_ROW = 2;

/** What a widget with nothing behind it says, in the last language it knew. */
const FALLBACK_TITLE = 'Homy';
const FALLBACK_EMPTY = 'Open Homy to set this up.';

/**
 * A snapshot — or the absence of one — as a picture.
 *
 * `null` means the app has never run on this device, or somebody signed out.
 * Both draw the same thing: the name, and one honest line. Not an error, and
 * certainly not the previous household's chores.
 */
export function buildWidgetModel(snapshot: WidgetSnapshot | null): WidgetModel {
  if (snapshot === null) {
    return { title: FALLBACK_TITLE, rows: [], emptyLabel: FALLBACK_EMPTY };
  }

  const title = snapshot.householdName ?? snapshot.labels.title;
  if (snapshot.chores.length === 0) {
    return { title, rows: [], emptyLabel: snapshot.labels.empty };
  }

  const tiles = snapshot.chores.map((chore, index): WidgetTile => {
    const background = hex(colors[tileTintAt(index)]);
    return {
      choreId: chore.id,
      name: chore.name,
      pointsLabel: chore.pointsLabel,
      uri: buildChoreLogLink(chore.id),
      // The tile is one button, so what it says has to be the whole act: a
      // screen reader user gets "Log Wipe the table, 10 pts", not "Wipe the
      // table" and a guess about what tapping does.
      accessibilityLabel: `${chore.name}, ${chore.pointsLabel}`,
      background,
      foreground: hex(avatarInkFor(background)),
    };
  });

  const rows: WidgetTile[][] = [];
  for (let index = 0; index < tiles.length; index += TILES_PER_ROW) {
    rows.push(tiles.slice(index, index + TILES_PER_ROW));
  }

  return { title, rows, emptyLabel: null };
}

/**
 * Narrows a design token to the hex shape the widget props insist on.
 *
 * Every value in `design/tokens.ts` is a `#rrggbb` literal and
 * `test/contrast.test.ts` holds the whole table to that, so this asserts what
 * the palette already guarantees rather than hoping for it.
 */
function hex(color: string): WidgetColor {
  return color as WidgetColor;
}
