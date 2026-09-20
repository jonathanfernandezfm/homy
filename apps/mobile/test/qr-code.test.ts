import { buildQrPayload } from '@homy/domain';
import { describe, expect, it } from 'vitest';
import {
  isDarkModule,
  QR_QUIET_ZONE,
  qrMatrix,
  qrPathData,
  qrSvgMarkup,
  qrViewBoxSize,
  STICKER_ERROR_CORRECTION,
} from '../src/features/stickers/qr-code';

const TOKEN = 'ZmFrZS10b2tlbi0wMDAx';
const PAYLOAD = buildQrPayload('http://localhost:3000', TOKEN);

describe('qrMatrix', () => {
  it('encodes a sticker URL as a square of modules', () => {
    const matrix = qrMatrix(PAYLOAD);

    expect(matrix.size).toBeGreaterThan(20);
    expect(matrix.modules).toHaveLength(matrix.size * matrix.size);
    expect(matrix.modules.every((module) => typeof module === 'boolean')).toBe(true);
  });

  it('draws the three finder patterns every QR has', () => {
    const matrix = qrMatrix(PAYLOAD);
    const corners = [
      [0, 0],
      [0, matrix.size - 7],
      [matrix.size - 7, 0],
    ] as const;

    for (const [row, column] of corners) {
      // A finder is a 7×7 ring: dark border, light inset, dark 3×3 core.
      expect(isDarkModule(matrix, row, column)).toBe(true);
      expect(isDarkModule(matrix, row + 1, column + 1)).toBe(false);
      expect(isDarkModule(matrix, row + 3, column + 3)).toBe(true);
    }
  });

  it('is deterministic, so two prints of one chore are the same sticker', () => {
    expect(qrMatrix(PAYLOAD)).toEqual(qrMatrix(PAYLOAD));
  });

  it('grows when asked to survive more damage', () => {
    expect(qrMatrix(PAYLOAD, 'H').size).toBeGreaterThan(qrMatrix(PAYLOAD, 'L').size);
    expect(STICKER_ERROR_CORRECTION).toBe('M');
  });
});

describe('isDarkModule', () => {
  it('reads outside the symbol as light rather than throwing', () => {
    const matrix = qrMatrix(PAYLOAD);

    expect(isDarkModule(matrix, -1, 0)).toBe(false);
    expect(isDarkModule(matrix, 0, matrix.size)).toBe(false);
  });
});

describe('qrPathData', () => {
  it('merges a run of dark modules into one rectangle', () => {
    const path = qrPathData({
      size: 3,
      modules: [true, true, false, false, false, false, true, false, false],
    });

    expect(path).toBe('M0 0h2v1h-2zM0 2h1v1h-1z');
  });

  it('closes a run that reaches the right edge', () => {
    const path = qrPathData({ size: 2, modules: [false, true, false, false] });

    expect(path).toBe('M1 0h1v1h-1z');
  });

  it('is empty for a symbol with no dark modules', () => {
    expect(qrPathData({ size: 2, modules: [false, false, false, false] })).toBe('');
  });

  it('covers every dark module of a real symbol', () => {
    const matrix = qrMatrix(PAYLOAD);
    const dark = matrix.modules.filter(Boolean).length;
    // Each rectangle is `h<width>`; the widths must add up to the module count.
    const covered = [...qrPathData(matrix).matchAll(/h(\d+)v1/g)].reduce(
      (total, match) => total + Number(match[1]),
      0,
    );

    expect(covered).toBe(dark);
  });
});

describe('qrViewBoxSize', () => {
  it('adds the quiet zone the QR spec requires on both sides', () => {
    const matrix = qrMatrix(PAYLOAD);

    expect(qrViewBoxSize(matrix)).toBe(matrix.size + QR_QUIET_ZONE * 2);
    expect(qrViewBoxSize(matrix, 0)).toBe(matrix.size);
  });
});

describe('qrSvgMarkup', () => {
  it('renders a standalone square that scales by its viewBox', () => {
    const matrix = qrMatrix(PAYLOAD);
    const svg = qrSvgMarkup(matrix, { size: 60 });
    const extent = qrViewBoxSize(matrix);

    expect(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"')).toBe(true);
    expect(svg).toContain(`width="60" height="60"`);
    expect(svg).toContain(`viewBox="0 0 ${extent} ${extent}"`);
    expect(svg).toContain(`translate(${QR_QUIET_ZONE} ${QR_QUIET_ZONE})`);
    expect(svg.endsWith('</g></svg>')).toBe(true);
  });

  it('leaves the quiet zone transparent when asked for no background', () => {
    const svg = qrSvgMarkup(qrMatrix(PAYLOAD), { size: 60, light: null });

    expect(svg).not.toContain('<rect');
  });

  it('takes its colours from the caller', () => {
    const svg = qrSvgMarkup(qrMatrix(PAYLOAD), { size: 60, dark: '#123456', light: '#abcdef' });

    expect(svg).toContain('fill="#123456"');
    expect(svg).toContain('fill="#abcdef"');
  });
});
