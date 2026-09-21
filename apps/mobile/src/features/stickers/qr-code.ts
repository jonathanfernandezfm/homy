import QRCode from 'qrcode';

/**
 * A chore's sticker, as geometry.
 *
 * The encoder is `qrcode` — the same library spec §2 names — but nothing here
 * uses its renderers: they draw onto a canvas or into an SVG string, and Homy
 * needs the modules themselves so the same matrix can be drawn by
 * `react-native-svg` on a phone, in the browser preview, and on a printed sheet
 * without three different code paths.
 *
 * What a sticker *says* is not decided here. It is `buildQrPayload` in
 * `@homy/domain`, which is the one authority on the sticker URL.
 */

/** Modules of quiet zone the QR spec requires around the symbol. */
export const QR_QUIET_ZONE = 4;

export type QrErrorCorrection = 'L' | 'M' | 'Q' | 'H';

/**
 * `M` recovers ~15 % of a damaged symbol. A sticker lives on a fridge door or
 * a bin lid and picks up grease, scratches and a corner peeled by a thumbnail,
 * so the lowest level is not worth the few millimetres it would save.
 */
export const STICKER_ERROR_CORRECTION: QrErrorCorrection = 'M';

export interface QrMatrix {
  /** Side length in modules, excluding the quiet zone. */
  readonly size: number;
  /** Row-major, `true` where a module is dark. Length is `size * size`. */
  readonly modules: readonly boolean[];
}

export function qrMatrix(
  value: string,
  errorCorrectionLevel: QrErrorCorrection = STICKER_ERROR_CORRECTION,
): QrMatrix {
  const symbol = QRCode.create(value, { errorCorrectionLevel });
  const { size, data } = symbol.modules;
  const modules: boolean[] = new Array(size * size);
  for (let index = 0; index < modules.length; index += 1) modules[index] = data[index] === 1;
  return { size, modules };
}

export function isDarkModule(matrix: QrMatrix, row: number, column: number): boolean {
  if (row < 0 || column < 0 || row >= matrix.size || column >= matrix.size) return false;
  return matrix.modules[row * matrix.size + column] === true;
}

/**
 * One SVG path covering every dark module, in module units — so the caller
 * scales it with a `viewBox` and never with a per-module `<Rect>`.
 *
 * Horizontally adjacent modules are merged into a single rectangle. A version-6
 * symbol has ~1 200 dark modules; as separate elements that is a thousand nodes
 * per sticker and twelve thousand on a sheet, which is the difference between a
 * preview that paints and one that locks the browser up.
 */
export function qrPathData(matrix: QrMatrix): string {
  const parts: string[] = [];

  for (let row = 0; row < matrix.size; row += 1) {
    let runStart = -1;
    for (let column = 0; column <= matrix.size; column += 1) {
      const dark = column < matrix.size && isDarkModule(matrix, row, column);
      if (dark && runStart === -1) runStart = column;
      if (!dark && runStart !== -1) {
        parts.push(`M${runStart} ${row}h${column - runStart}v1h-${column - runStart}z`);
        runStart = -1;
      }
    }
  }

  return parts.join('');
}

/** Side of the drawing, in module units, including the quiet zone both sides. */
export function qrViewBoxSize(matrix: QrMatrix, quietZone: number = QR_QUIET_ZONE): number {
  return matrix.size + quietZone * 2;
}

export interface QrSvgOptions {
  /** Side of the rendered square, in whatever unit the caller works in. */
  readonly size: number;
  readonly quietZone?: number;
  readonly dark?: string;
  /** `null` leaves the quiet zone transparent. */
  readonly light?: string | null;
}

/**
 * The same geometry as a standalone `<svg>` element, for anywhere a React tree
 * cannot go — a print document, a share sheet, an exported file.
 */
export function qrSvgMarkup(matrix: QrMatrix, options: QrSvgOptions): string {
  const quietZone = options.quietZone ?? QR_QUIET_ZONE;
  const extent = qrViewBoxSize(matrix, quietZone);
  const dark = options.dark ?? '#2C3527';
  const light = options.light === undefined ? '#FCF8EC' : options.light;
  const background =
    light === null ? '' : `<rect width="${extent}" height="${extent}" fill="${light}"/>`;

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${options.size}" height="${options.size}"`,
    ` viewBox="0 0 ${extent} ${extent}" shape-rendering="crispEdges" role="img">`,
    background,
    `<g transform="translate(${quietZone} ${quietZone})">`,
    `<path d="${qrPathData(matrix)}" fill="${dark}"/>`,
    '</g></svg>',
  ].join('');
}
