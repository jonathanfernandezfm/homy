import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { colors } from '../src/design/tokens';

/**
 * `public/manifest.webmanifest` is static JSON copied into the export verbatim,
 * so it cannot import the palette the way `app/+html.tsx` does. Its two colours
 * are therefore written out by hand, and this holds them to the tokens.
 *
 * The failure it prevents is the quiet kind: a home-screen app whose splash and
 * browser chrome are a different colour from its first screen, which only shows
 * up on a phone after somebody has added the icon.
 */
const manifest = JSON.parse(
  readFileSync(join(__dirname, '..', 'public', 'manifest.webmanifest'), 'utf8'),
) as Record<string, unknown>;

describe('the web app manifest', () => {
  it('paints the same paper the app does', () => {
    expect(manifest.theme_color).toBe(colors.paper);
    expect(manifest.background_color).toBe(colors.paper);
  });

  it('launches as an app rather than a browser tab', () => {
    expect(manifest.display).toBe('standalone');
    expect(manifest.start_url).toBe('/');
    expect(manifest.scope).toBe('/');
  });

  it('carries everything a browser asks for before it offers to install', () => {
    // `id` is the app's identity across manifest changes — without it Chrome
    // derives one from `start_url`, and moving that would orphan every
    // installed copy. The names are what the install prompt and the launcher
    // show.
    expect(manifest.id).toBe('/');
    expect(manifest.name).toBe('Homy');
    expect(manifest.short_name).toBe('Homy');
  });

  it('names the icons the export actually ships', () => {
    // The `src` values are absolute paths served from the export root; every
    // file in `public/` lands there (see `apps/mobile/Dockerfile.web`).
    //
    // The maskable one is its own file on purpose. Android crops a maskable
    // icon to whatever shape the launcher uses, keeping only a centred circle
    // 80% as wide — and `icon-512.png` is painted to its edges, so offering it
    // as maskable would cut the cats' ears off. `icon-maskable-512.png` is the
    // same art shrunk into that circle (`docs/assets-needed.md`).
    expect(manifest.icons).toEqual([
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ]);
    for (const icon of manifest.icons as { src: string }[]) {
      expect(existsSync(join(__dirname, '..', 'public', icon.src))).toBe(true);
    }
  });
});
