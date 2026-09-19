/**
 * WCAG 2.1 contrast, in the design layer rather than in a test helper, because
 * one component actually decides a colour with it: an avatar is filled with a
 * member's hue and has to know whether its initials are ink or paper.
 *
 * The rest of the palette is hand-picked and checked by `test/contrast.test.ts`
 * — computing every pair at runtime would spend milliseconds per render to
 * rediscover values that cannot change without a commit (spec §6: text ≥ 4.5:1).
 */

/** Text at or above this size clears the large-text threshold (WCAG 1.4.3). */
export const LARGE_TEXT_SIZE = 24;
/** Bold text at or above this one does too. */
export const LARGE_BOLD_TEXT_SIZE = 18.66;

export const MIN_TEXT_CONTRAST = 4.5;
export const MIN_LARGE_TEXT_CONTRAST = 3;

/** `#RGB` and `#RRGGBB`, with or without the hash. */
function channels(color: string): readonly [number, number, number] {
  const hex = color.replace('#', '');
  const full =
    hex.length === 3
      ? [...hex].map((digit) => digit + digit).join('')
      : hex.padEnd(6, '0').slice(0, 6);
  const read = (at: number): number => Number.parseInt(full.slice(at, at + 2), 16) / 255;
  return [read(0), read(2), read(4)];
}

/** sRGB → linear, the gamma step the ratio is defined on. */
function linearize(channel: number): number {
  return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
}

export function relativeLuminance(color: string): number {
  const [red, green, blue] = channels(color).map(linearize) as [number, number, number];
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

/** The WCAG ratio between two opaque colours; 1 is identical, 21 is black on white. */
export function contrastRatio(foreground: string, background: string): number {
  const first = relativeLuminance(foreground);
  const second = relativeLuminance(background);
  const lighter = Math.max(first, second);
  const darker = Math.min(first, second);
  return (lighter + 0.05) / (darker + 0.05);
}

/**
 * Whichever of two text colours reads better on `background`. Ties go to the
 * first argument, which is how the caller says which one it would rather use.
 */
export function betterTextColor(
  background: string,
  preferred: string,
  alternative: string,
): string {
  return contrastRatio(alternative, background) > contrastRatio(preferred, background)
    ? alternative
    : preferred;
}
