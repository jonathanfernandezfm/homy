import { qrMatrix, qrSvgMarkup } from './qr-code';
import {
  paginate,
  type SheetLayout,
  sheetLayout,
  slotPosition,
  stickerParts,
} from './sticker-sheet';

/**
 * The printable sheet, as one self-contained HTML document.
 *
 * A separate document rather than a print stylesheet over the app: the sheet
 * has to come out at exactly 60 mm on paper, and the only way to be sure of
 * that is to author the page in millimetres with `@page size: A4` and nothing
 * else on it. It also makes this the one part of printing that is *pure* — a
 * string in, a string out — so the layout can be tested without a browser,
 * which is the only place this feature can be exercised at all.
 *
 * No external reference of any kind: the QR symbols are inline `<svg>`, the
 * type falls back to whatever the printer has, and there is no script beyond
 * the one line that opens the print dialog. A print document that fetches
 * something is a print document that prints blank when it cannot.
 */

export interface StickerItem {
  /** The chore's name, already translated. */
  readonly name: string;
  /** `buildQrPayload(PUBLIC_URL, chore.qrToken)` — the URL the sticker encodes. */
  readonly payload: string;
}

export interface StickerDocumentOptions {
  /** The document's title, which is also what a "print to PDF" file is called. */
  readonly title: string;
  readonly items: readonly StickerItem[];
  /** "Cut along the thin line around each sticker." */
  readonly cutHint: string;
  readonly layout?: SheetLayout;
  /** Off in tests, so a document can be built without a print dialog in it. */
  readonly autoPrint?: boolean;
}

const INK = '#2C3527';
const INK_SOFT = '#5C6754';
const PAPER = '#FFFFFF';
const CUT_LINE = '#CFC3A2';

/** Everything that could close a tag or open an entity, in one pass. */
export function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function stickerMarkup(item: StickerItem, layout: SheetLayout, index: number): string {
  const position = slotPosition(index, layout);
  const parts = stickerParts(layout.sticker);
  const qr = qrSvgMarkup(qrMatrix(item.payload), {
    size: parts.qr,
    // The QR is drawn straight onto the paper: a white square behind it would
    // print as a visible panel on anything but pure-white stock.
    light: null,
    dark: INK,
  });

  return [
    `<div class="sticker" style="left:${position.x}mm;top:${position.y}mm">`,
    `<div class="qr" style="width:${parts.qr}mm;height:${parts.qr}mm">${qr}</div>`,
    `<div class="name">${escapeHtml(item.name)}</div>`,
    '</div>',
  ].join('');
}

function pageMarkup(items: readonly StickerItem[], layout: SheetLayout, hint: string): string {
  return [
    '<section class="page">',
    items.map((item, index) => stickerMarkup(item, layout, index)).join(''),
    `<p class="hint">${escapeHtml(hint)}</p>`,
    '</section>',
  ].join('');
}

function styles(layout: SheetLayout): string {
  const parts = stickerParts(layout.sticker);
  return `
    @page { size: ${layout.page.width}mm ${layout.page.height}mm; margin: 0; }
    * { box-sizing: border-box; }
    html, body { margin: 0; padding: 0; background: ${PAPER}; color: ${INK}; }
    body { font-family: Georgia, "Times New Roman", serif; }
    .page {
      position: relative;
      width: ${layout.page.width}mm;
      height: ${layout.page.height}mm;
      overflow: hidden;
      page-break-after: always;
    }
    .page:last-of-type { page-break-after: auto; }
    .sticker {
      position: absolute;
      width: ${layout.sticker}mm;
      height: ${layout.sticker}mm;
      padding: ${parts.padding}mm;
      border: 0.2mm dashed ${CUT_LINE};
      border-radius: ${layout.sticker * 0.12}mm;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: flex-start;
      text-align: center;
    }
    .qr { display: block; }
    .name {
      width: 100%;
      height: ${parts.caption}mm;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: ${parts.nameFontSize}mm;
      line-height: ${parts.nameLineHeight}mm;
      overflow: hidden;
    }
    .hint {
      position: absolute;
      left: ${layout.marginX}mm;
      bottom: ${Math.max(2, layout.marginY / 3)}mm;
      margin: 0;
      font-size: 3mm;
      color: ${INK_SOFT};
    }
    /* The cut guides are for scissors, not for the eye: on screen they are the
       only thing that shows where one sticker ends, so they stay either way. */
    @media screen {
      body { background: #EFEAD9; padding: 8mm 0; }
      .page { margin: 0 auto 8mm; background: ${PAPER}; box-shadow: 0 2mm 6mm rgba(0,0,0,.12); }
    }
  `;
}

export function buildStickerDocument(options: StickerDocumentOptions): string {
  const layout = options.layout ?? sheetLayout();
  const pages = paginate(options.items, layout.perPage);
  const title = escapeHtml(options.title);
  const body =
    pages.length === 0
      ? ''
      : pages.map((page) => pageMarkup(page, layout, options.cutHint)).join('');

  return [
    '<!doctype html><html lang="en"><head><meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    `<title>${title}</title>`,
    `<style>${styles(layout)}</style>`,
    '</head>',
    // The dialog is opened by the document itself rather than by the opener, so
    // it cannot fire before the symbols have been laid out.
    `<body${options.autoPrint === false ? '' : ' onload="window.print()"'}>`,
    body,
    '</body></html>',
  ].join('');
}
