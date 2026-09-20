import { buildQrPayload } from '@homy/domain';
import { describe, expect, it } from 'vitest';
import {
  buildStickerDocument,
  escapeHtml,
  type StickerItem,
} from '../src/features/stickers/sticker-document';
import {
  STICKER_SIZE_MM,
  STICKERS_PER_PAGE,
  sheetLayout,
} from '../src/features/stickers/sticker-sheet';

function item(index: number): StickerItem {
  return {
    name: `Chore ${index}`,
    payload: buildQrPayload('http://localhost:3000', `token-000000000${index}`),
  };
}

function items(count: number): readonly StickerItem[] {
  return Array.from({ length: count }, (_, index) => item(index));
}

const options = { title: 'Homy stickers', cutHint: 'Cut here', autoPrint: false as const };

describe('escapeHtml', () => {
  it('neutralises everything that could close a tag', () => {
    expect(escapeHtml(`<b>"Ana & Luis"</b> 'x'`)).toBe(
      '&lt;b&gt;&quot;Ana &amp; Luis&quot;&lt;/b&gt; &#39;x&#39;',
    );
  });

  it('escapes the ampersand first, so an entity is not double-encoded wrongly', () => {
    expect(escapeHtml('&lt;')).toBe('&amp;lt;');
  });
});

describe('buildStickerDocument', () => {
  it('is a complete standalone document', () => {
    const html = buildStickerDocument({ ...options, items: items(1) });

    expect(html.startsWith('<!doctype html>')).toBe(true);
    expect(html.endsWith('</body></html>')).toBe(true);
    expect(html).toContain('<title>Homy stickers</title>');
  });

  it('asks the printer for A4 with no margin of its own', () => {
    const layout = sheetLayout();
    const html = buildStickerDocument({ ...options, items: items(1) });

    expect(html).toContain(
      `@page { size: ${layout.page.width}mm ${layout.page.height}mm; margin: 0; }`,
    );
    expect(html).toContain(`width: ${STICKER_SIZE_MM}mm`);
  });

  it('never reaches outside itself for anything', () => {
    const html = buildStickerDocument({ ...options, items: items(12) });

    expect(html).not.toMatch(/<img|<link|<script src|@import|url\(/i);
    // The QR symbols are inline SVG, one per sticker.
    expect([...html.matchAll(/<svg /g)]).toHaveLength(12);
  });

  it('starts a new page every twelve stickers', () => {
    const html = buildStickerDocument({ ...options, items: items(13) });

    expect([...html.matchAll(/class="page"/g)]).toHaveLength(2);
    expect([...html.matchAll(/class="sticker"/g)]).toHaveLength(13);
  });

  it('positions every sticker of a full page inside the page', () => {
    const layout = sheetLayout();
    const html = buildStickerDocument({ ...options, items: items(STICKERS_PER_PAGE) });
    const positions = [...html.matchAll(/left:([\d.]+)mm;top:([\d.]+)mm/g)].map((match) => ({
      left: Number(match[1]),
      top: Number(match[2]),
    }));

    expect(positions).toHaveLength(STICKERS_PER_PAGE);
    for (const { left, top } of positions) {
      expect(left).toBeGreaterThanOrEqual(0);
      expect(top).toBeGreaterThanOrEqual(0);
      expect(left + layout.sticker).toBeLessThanOrEqual(layout.page.width);
      expect(top + layout.sticker).toBeLessThanOrEqual(layout.page.height);
    }
  });

  it('renders a chore name that contains markup as text', () => {
    const html = buildStickerDocument({
      ...options,
      items: [{ name: '<script>alert(1)</script>', payload: item(0).payload }],
    });

    expect(html).not.toContain('<script>alert(1)</script>');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
  });

  it('has an empty body and no page for an empty selection', () => {
    const html = buildStickerDocument({ ...options, items: [] });

    expect(html).not.toContain('class="page"');
    expect(html).toContain('<body>');
  });

  it('opens the print dialog by default, and not when the caller says not to', () => {
    expect(buildStickerDocument({ ...options, items: items(1), autoPrint: undefined })).toContain(
      'onload="window.print()"',
    );
    expect(buildStickerDocument({ ...options, items: items(1) })).not.toContain('onload');
  });

  it('prints the cut guide once per page', () => {
    const html = buildStickerDocument({ ...options, items: items(13) });

    expect([...html.matchAll(/class="hint"/g)]).toHaveLength(2);
    expect(html).toContain('Cut here');
  });
});
