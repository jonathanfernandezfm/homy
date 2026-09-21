import { describe, expect, it } from 'vitest';
import {
  A4_PORTRAIT,
  fitsOnPage,
  pageCount,
  paginate,
  STICKER_COLUMNS,
  STICKER_GAP_MM,
  STICKER_NAME_LINES,
  STICKER_ROWS,
  STICKER_SIZE_MM,
  STICKERS_PER_PAGE,
  sheetLayout,
  slotPosition,
  stickerParts,
} from '../src/features/stickers/sticker-sheet';

describe('sheetLayout', () => {
  it('lays twelve 60 mm stickers out on A4 (spec §6)', () => {
    const layout = sheetLayout();

    expect(layout.page).toEqual(A4_PORTRAIT);
    expect(layout.sticker).toBe(STICKER_SIZE_MM);
    expect([layout.columns, layout.rows]).toEqual([STICKER_COLUMNS, STICKER_ROWS]);
    expect(layout.perPage).toBe(STICKERS_PER_PAGE);
    expect(layout.perPage).toBe(12);
  });

  it('centres the block, which is where the margins come from', () => {
    const layout = sheetLayout();

    // 3 × 60 + 2 × 5 = 190 across 210; 4 × 60 + 3 × 5 = 255 down 297.
    expect(layout.marginX).toBe(10);
    expect(layout.marginY).toBe(21);
    expect(fitsOnPage(layout)).toBe(true);
  });

  it('keeps the printed block inside the page on every side', () => {
    const layout = sheetLayout();
    const last = slotPosition(layout.perPage - 1, layout);

    expect(last.x + layout.sticker).toBeCloseTo(layout.page.width - layout.marginX, 10);
    expect(last.y + layout.sticker).toBeCloseTo(layout.page.height - layout.marginY, 10);
  });

  it('reports a selection that cannot be printed instead of shrinking it', () => {
    const tooWide = sheetLayout({ columns: 5 });

    expect(tooWide.marginX).toBeLessThan(0);
    expect(fitsOnPage(tooWide)).toBe(false);
  });
});

describe('slotPosition', () => {
  it('fills a page in reading order', () => {
    const layout = sheetLayout();

    expect(slotPosition(0, layout)).toMatchObject({ row: 0, column: 0, x: 10, y: 21 });
    expect(slotPosition(2, layout)).toMatchObject({ row: 0, column: 2 });
    expect(slotPosition(3, layout)).toMatchObject({ row: 1, column: 0 });
    expect(slotPosition(11, layout)).toMatchObject({ row: 3, column: 2 });
  });

  it('steps by exactly one sticker plus one gutter', () => {
    const layout = sheetLayout();
    const first = slotPosition(0, layout);
    const second = slotPosition(1, layout);
    const below = slotPosition(STICKER_COLUMNS, layout);

    expect(second.x - first.x).toBe(STICKER_SIZE_MM + STICKER_GAP_MM);
    expect(below.y - first.y).toBe(STICKER_SIZE_MM + STICKER_GAP_MM);
  });
});

describe('paginate', () => {
  const items = Array.from({ length: 14 }, (_, index) => index);

  it('leaves the last page short rather than padding it', () => {
    const pages = paginate(items, STICKERS_PER_PAGE);

    expect(pages).toHaveLength(2);
    expect(pages[0]).toHaveLength(12);
    expect(pages[1]).toEqual([12, 13]);
  });

  it('has no pages for an empty selection', () => {
    expect(paginate([], STICKERS_PER_PAGE)).toEqual([]);
  });

  it('refuses a page that holds nothing', () => {
    expect(() => paginate(items, 0)).toThrow(RangeError);
  });
});

describe('pageCount', () => {
  it('counts sheets the way a printer would', () => {
    expect(pageCount(0)).toBe(0);
    expect(pageCount(1)).toBe(1);
    expect(pageCount(12)).toBe(1);
    expect(pageCount(13)).toBe(2);
  });
});

describe('stickerParts', () => {
  it('divides a sticker up without overflowing it', () => {
    const parts = stickerParts();

    expect(parts.qr + parts.padding * 2 + parts.caption).toBeCloseTo(STICKER_SIZE_MM, 10);
    expect(parts.qr).toBeGreaterThan(STICKER_SIZE_MM / 2);
  });

  it('scales with the sticker it is given', () => {
    const half = stickerParts(STICKER_SIZE_MM / 2);

    expect(half.qr).toBeCloseTo(stickerParts().qr / 2, 10);
    expect(half.nameFontSize).toBeCloseTo(stickerParts().nameFontSize / 2, 10);
  });

  it('leaves the caption band room for a whole two-line name', () => {
    for (const sticker of [20, 40, STICKER_SIZE_MM, 80, 120]) {
      const parts = stickerParts(sticker);

      // The band is what both renderers clip to, so a name that needs both its
      // lines must fit inside it rather than bleed past the cut guide.
      expect(parts.nameLineHeight * STICKER_NAME_LINES).toBeLessThanOrEqual(parts.caption);
    }
  });
});
