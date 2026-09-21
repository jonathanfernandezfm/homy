import { spacing, tileSize } from './tokens';

/**
 * The arithmetic behind how wide things are allowed to be.
 *
 * Two jobs live here, and they are the same job at two scales: how wide a
 * *column of content* is on a given window, and how a row of tiles divides that
 * column into tracks. Both are pure functions over plain numbers so they can be
 * checked in `test/layout.test.ts` rather than eyeballed in a screenshot —
 * which is exactly how a grid ends up three columns wide with a fourth column's
 * worth of empty paper beside it.
 */

/**
 * The widest a column of content is ever drawn.
 *
 * Hofy is a phone app that happens to render in a browser, and a card stretched
 * across 1 280 px of desktop is a card nobody can read. 560 px is a little wider
 * than the largest phone the design targets, so nothing changes on a handset and
 * a wide window gets a centred column with the paper showing either side.
 */
export const CONTENT_MAX_WIDTH = 560;

/** The content column's outer width — what `Screen` gives its padded body. */
export function contentColumnWidth(windowWidth: number): number {
  if (!Number.isFinite(windowWidth) || windowWidth <= 0) return 0;
  return Math.min(windowWidth, CONTENT_MAX_WIDTH);
}

/** What is left of that column once `Screen`'s own horizontal padding is out. */
export function contentInnerWidth(windowWidth: number): number {
  return Math.max(0, contentColumnWidth(windowWidth) - spacing.lg * 2);
}

/**
 * The column floor every grid of chore squircles shares — Home's quick log, the
 * sticker sheet's picker, onboarding's starter chores.
 *
 * One number rather than one per screen, because they are the same grid seen
 * three times and a person moving between them should find the same rhythm:
 * four columns on a 412 px phone, three on a 390 or a 360. It is the squircle
 * plus a shoulder wide enough for a two-word name under it; `gridTracks`
 * stretches whatever is left over, so this is a floor and never a size.
 */
export const CHORE_COLUMN_MIN_WIDTH = tileSize.md + spacing.md;

export interface GridTrackOptions {
  /** The narrowest a column may be; below it the grid drops one. */
  readonly minColumnWidth: number;
  /** The space between two columns, and between two rows. */
  readonly gap: number;
  /** Caps the count where more columns than items would read as a table. */
  readonly maxColumns?: number;
}

export interface GridTracks {
  /** How many tiles sit on a full row. Always at least one. */
  readonly columns: number;
  /**
   * One width per column, left to right. They sum — with the gaps — to exactly
   * the width the grid was given, which is the whole point of this module.
   */
  readonly widths: readonly number[];
}

/**
 * Divides a measured width into as many columns of at least `minColumnWidth` as
 * fit, and hands back the exact width of each one.
 *
 * Every number is a whole pixel, and the remainder is handed out a pixel at a
 * time to the leftmost columns rather than dropped. Both halves matter:
 * fractional widths wrap a row early the moment a browser rounds one of them
 * up, and a floor with the remainder thrown away leaves the dead strip on the
 * right that this whole exercise started from. The difference between the
 * widest and the narrowest column is at most one pixel, which no eye has ever
 * caught on a squircle.
 */
export function gridTracks(available: number, options: GridTrackOptions): GridTracks {
  const room = Number.isFinite(available) ? Math.max(0, Math.floor(available)) : 0;
  // A column plus the gap that follows it; guarded so a zero-width tile cannot
  // ask for an infinite number of columns.
  const step = Math.max(1, Math.floor(options.minColumnWidth) + Math.floor(options.gap));
  // `+ gap`: the last column on a row has no gap after it.
  const fits = Math.floor((room + Math.floor(options.gap)) / step);
  const capped = options.maxColumns === undefined ? fits : Math.min(fits, options.maxColumns);
  const columns = Math.max(1, capped);

  const track = Math.max(0, room - Math.floor(options.gap) * (columns - 1));
  const base = Math.floor(track / columns);
  const remainder = track - base * columns;

  return {
    columns,
    widths: Array.from({ length: columns }, (_, index) => base + (index < remainder ? 1 : 0)),
  };
}
