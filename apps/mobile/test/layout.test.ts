import { describe, expect, it } from 'vitest';
import {
  CHORE_COLUMN_MIN_WIDTH,
  CONTENT_MAX_WIDTH,
  contentColumnWidth,
  contentInnerWidth,
  gridTracks,
} from '../src/design/layout';

/** The widths the audit walks, plus the two extremes either side of them. */
const WINDOW_WIDTHS = [320, 360, 390, 412, 430, 768, 1024, 1280, 1920];

describe('contentColumnWidth', () => {
  it('leaves a phone exactly as wide as it is', () => {
    expect(contentColumnWidth(360)).toBe(360);
    expect(contentColumnWidth(412)).toBe(412);
  });

  it('caps a wide window at the reading column', () => {
    expect(contentColumnWidth(768)).toBe(CONTENT_MAX_WIDTH);
    expect(contentColumnWidth(1280)).toBe(CONTENT_MAX_WIDTH);
  });

  it('never returns a negative or nonsense width', () => {
    expect(contentColumnWidth(0)).toBe(0);
    expect(contentColumnWidth(-100)).toBe(0);
    expect(contentColumnWidth(Number.NaN)).toBe(0);
  });
});

describe('contentInnerWidth', () => {
  it('takes the screen padding off both sides', () => {
    expect(contentInnerWidth(412)).toBe(380);
    expect(contentInnerWidth(360)).toBe(328);
  });

  it('stays inside the capped column on a desktop', () => {
    expect(contentInnerWidth(1280)).toBe(CONTENT_MAX_WIDTH - 32);
  });

  it('floors at zero rather than going negative on a sliver of a window', () => {
    expect(contentInnerWidth(8)).toBe(0);
  });
});

describe('gridTracks', () => {
  it('fits as many columns as the minimum width allows', () => {
    expect(gridTracks(380, { minColumnWidth: 88, gap: 12 }).columns).toBe(3);
    expect(gridTracks(328, { minColumnWidth: 56, gap: 8 }).columns).toBe(5);
    expect(gridTracks(380, { minColumnWidth: 56, gap: 8 }).columns).toBe(6);
  });

  it('fills the row exactly, so no dead column is left on the right', () => {
    for (const window of WINDOW_WIDTHS) {
      const available = contentInnerWidth(window);
      const tracks = gridTracks(available, { minColumnWidth: 88, gap: 12 });
      const used = tracks.widths.reduce((sum, width) => sum + width, 0) + 12 * (tracks.columns - 1);
      expect(used).toBe(Math.floor(available));
    }
  });

  it('hands the leftover pixels out one at a time, never more', () => {
    const tracks = gridTracks(380, { minColumnWidth: 88, gap: 12 });
    // (380 − 24) / 3 is 118.67: two columns take 119 and the third takes 118.
    expect(tracks.widths).toEqual([119, 119, 118]);
  });

  it('gives whole pixels only, so a browser cannot round a row into wrapping', () => {
    for (const window of WINDOW_WIDTHS) {
      const tracks = gridTracks(contentInnerWidth(window) + 0.5, {
        minColumnWidth: 84,
        gap: 12,
      });
      for (const width of tracks.widths) expect(Number.isInteger(width)).toBe(true);
    }
  });

  it('never goes below the minimum column width while it still fits', () => {
    for (const window of WINDOW_WIDTHS) {
      const available = contentInnerWidth(window);
      if (available < 88) continue;
      const tracks = gridTracks(available, { minColumnWidth: 88, gap: 12 });
      for (const width of tracks.widths) expect(width).toBeGreaterThanOrEqual(88);
    }
  });

  it('honours a cap, so six swatches never become seven columns', () => {
    expect(gridTracks(560, { minColumnWidth: 48, gap: 8, maxColumns: 6 }).columns).toBe(6);
    expect(gridTracks(560, { minColumnWidth: 48, gap: 8 }).columns).toBeGreaterThan(6);
  });

  it('gives every chore grid the same rhythm across the phone widths', () => {
    // The whole point of sharing one floor: quick log, the sticker picker and
    // onboarding break at the same widths, so moving between them feels like
    // moving around one app rather than three.
    const columnsAt = (window: number) =>
      gridTracks(contentInnerWidth(window), {
        minColumnWidth: CHORE_COLUMN_MIN_WIDTH,
        gap: 12,
      }).columns;

    expect(columnsAt(360)).toBe(3);
    expect(columnsAt(390)).toBe(3);
    expect(columnsAt(412)).toBe(4);
  });

  it('keeps one column when nothing fits, rather than none', () => {
    expect(gridTracks(40, { minColumnWidth: 88, gap: 12 })).toEqual({
      columns: 1,
      widths: [40],
    });
    expect(gridTracks(0, { minColumnWidth: 88, gap: 12 })).toEqual({ columns: 1, widths: [0] });
    expect(gridTracks(Number.NaN, { minColumnWidth: 88, gap: 12 })).toEqual({
      columns: 1,
      widths: [0],
    });
  });

  it('survives a zero-width tile instead of asking for infinite columns', () => {
    const tracks = gridTracks(328, { minColumnWidth: 0, gap: 0 });
    expect(Number.isFinite(tracks.columns)).toBe(true);
    expect(tracks.widths).toHaveLength(tracks.columns);
  });
});
