/**
 * The printable sticker sheet, as geometry.
 *
 * Spec §6 fixes three numbers — A4, a 3×4 grid, 60 mm stickers — and those
 * three are enough to determine everything else, so nothing below is a
 * designer's guess at a margin. The block of twelve is laid out with a fixed
 * gutter and then centred on the page, which is what makes the margins come
 * out at 10 mm and 21 mm rather than at whatever a spreadsheet suggested.
 *
 * Millimetres, everywhere. A printed sticker has to be 60 mm wide on paper or
 * it does not fit the label sheet it is cut from, and CSS speaks `mm` natively.
 * The screen preview scales the same numbers; it never keeps its own copy.
 */

export interface Size {
  readonly width: number;
  readonly height: number;
}

/** ISO A4, portrait, in millimetres. */
export const A4_PORTRAIT: Size = { width: 210, height: 297 };

/** Side of one square sticker, in millimetres (spec §6). */
export const STICKER_SIZE_MM = 60;

export const STICKER_COLUMNS = 3;
export const STICKER_ROWS = 4;
export const STICKERS_PER_PAGE = STICKER_COLUMNS * STICKER_ROWS;

/**
 * Space between two stickers. Enough for scissors and for the 1 px cut guide
 * printed around each one, and small enough that the block still centres on A4
 * with a margin a home printer will not clip.
 */
export const STICKER_GAP_MM = 5;

export interface SheetLayout {
  readonly page: Size;
  readonly sticker: number;
  readonly columns: number;
  readonly rows: number;
  readonly perPage: number;
  readonly gap: number;
  /** Derived: the block of stickers, centred. */
  readonly marginX: number;
  readonly marginY: number;
}

export interface SheetOptions {
  readonly page?: Size;
  readonly sticker?: number;
  readonly columns?: number;
  readonly rows?: number;
  readonly gap?: number;
}

/**
 * The layout, with every derived number computed rather than written down.
 *
 * A margin can come out negative — a caller asking for five 60 mm stickers
 * across A4 — and it is deliberately not clamped here: `fitsOnPage` is the
 * question, and silently shrinking a sticker to make it "fit" would print a
 * sheet whose labels no longer match the backing paper they were cut for.
 */
export function sheetLayout(options: SheetOptions = {}): SheetLayout {
  const page = options.page ?? A4_PORTRAIT;
  const sticker = options.sticker ?? STICKER_SIZE_MM;
  const columns = options.columns ?? STICKER_COLUMNS;
  const rows = options.rows ?? STICKER_ROWS;
  const gap = options.gap ?? STICKER_GAP_MM;

  const blockWidth = columns * sticker + (columns - 1) * gap;
  const blockHeight = rows * sticker + (rows - 1) * gap;

  return {
    page,
    sticker,
    columns,
    rows,
    perPage: columns * rows,
    gap,
    marginX: (page.width - blockWidth) / 2,
    marginY: (page.height - blockHeight) / 2,
  };
}

export function fitsOnPage(layout: SheetLayout): boolean {
  return layout.marginX >= 0 && layout.marginY >= 0;
}

export interface SlotPosition {
  readonly row: number;
  readonly column: number;
  /** Distance from the left edge of the page to the sticker's left edge, in mm. */
  readonly x: number;
  /** Distance from the top edge of the page to the sticker's top edge, in mm. */
  readonly y: number;
}

/** Where the `index`-th sticker of a page sits. Reading order, left to right. */
export function slotPosition(index: number, layout: SheetLayout): SlotPosition {
  const row = Math.floor(index / layout.columns);
  const column = index % layout.columns;
  return {
    row,
    column,
    x: layout.marginX + column * (layout.sticker + layout.gap),
    y: layout.marginY + row * (layout.sticker + layout.gap),
  };
}

/**
 * Splits a selection into pages of `perPage`.
 *
 * The last page is left short rather than padded: an empty slot is a piece of
 * sticker paper somebody can still write on, and filling it with a repeat of
 * the first chore would waste a label and confuse a scan.
 */
export function paginate<T>(items: readonly T[], perPage: number): readonly (readonly T[])[] {
  if (perPage < 1) throw new RangeError(`A page must hold at least one sticker: ${perPage}`);
  const pages: T[][] = [];
  for (let start = 0; start < items.length; start += perPage) {
    pages.push(items.slice(start, start + perPage));
  }
  return pages;
}

/** How many A4 sheets a selection costs, which is what the button promises. */
export function pageCount(total: number, perPage: number = STICKERS_PER_PAGE): number {
  if (perPage < 1) throw new RangeError(`A page must hold at least one sticker: ${perPage}`);
  return Math.ceil(Math.max(0, total) / perPage);
}

/* --------------------------------------------------- inside one sticker */

export interface StickerParts {
  /** Side of the QR symbol, in mm. */
  readonly qr: number;
  /** Padding between the cut line and anything printed, in mm. */
  readonly padding: number;
  /** Height reserved for the icon and the chore's name, in mm. */
  readonly caption: number;
  /** Type size of the chore's name, in mm. */
  readonly nameFontSize: number;
  /** One line of that name, in mm. */
  readonly nameLineHeight: number;
}

/** A name longer than this wraps; longer than two lines it is elided. */
export const STICKER_NAME_LINES = 2;

/**
 * How a 60 mm square is divided up. The QR takes what is left after the
 * caption, because the symbol is the only part that has to survive a phone
 * camera at arm's length: a name that wraps to two lines is still readable at
 * 4 mm, a QR that lost 4 mm is a QR that needs a second try.
 *
 * The type size belongs here rather than in either renderer. The print document
 * and the on-screen preview are meant to be the same sheet at two scales, and
 * the preview drawing the name in the *app's* 12 px caption instead of the
 * sheet's own 4.5 mm is exactly how "Lavar los platos" ended up with its second
 * line sliced off by the cut line. `stickerParts` is now the only place either
 * of them can learn how big a name is, and the caption band is wide enough for
 * `STICKER_NAME_LINES` of it by construction (`test/sticker-sheet.test.ts`).
 */
export function stickerParts(sticker: number = STICKER_SIZE_MM): StickerParts {
  const padding = sticker * 0.08;
  const caption = sticker * 0.22;
  const nameFontSize = sticker * 0.075;
  return {
    qr: sticker - padding * 2 - caption,
    padding,
    caption,
    nameFontSize,
    nameLineHeight: nameFontSize * 1.1,
  };
}
