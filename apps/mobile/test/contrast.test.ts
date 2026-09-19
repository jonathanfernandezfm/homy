import { describe, expect, it } from 'vitest';
import {
  contrastRatio,
  LARGE_BOLD_TEXT_SIZE,
  LARGE_TEXT_SIZE,
  MIN_LARGE_TEXT_CONTRAST,
  MIN_TEXT_CONTRAST,
} from '../src/design/contrast';
import { avatarInkFor, colors, fontSize, memberAvatarColors } from '../src/design/tokens';

/**
 * Spec §6: "contrast ≥ 4.5:1 for text". Every text-on-background pair the UI
 * actually paints is listed below with the size it is painted at, and held to
 * the WCAG threshold for that size.
 *
 * The table is written out rather than read off the components, because the
 * components are `.tsx` that import `react-native` and this suite runs in plain
 * Node. It imports the *tokens*, though, so the numbers below cannot drift away
 * from the palette — changing a hex here fails these tests, which is the point.
 * Each row names the file it mirrors; a component that starts using a different
 * token has to add its row.
 */

interface Pair {
  /** Where this pair is painted, so a failure points at a file. */
  readonly where: string;
  readonly text: string;
  readonly on: string;
  readonly size: number;
  readonly bold?: boolean;
}

/** The two hexes components define locally, next to the tokens they sit on. */
const MARIGOLD_TINT = '#F6E3C4';
const MARIGOLD_INK = '#7A4F12';
const TERRACOTTA_TINT = '#F4D9D1';
const TERRACOTTA_INK = '#8A2F1B';
const TEAL_INK = '#20504F';

const PAIRS: readonly Pair[] = [
  // ------------------------------------------------ design/typography.ts
  { where: 'text display on paper', text: colors.ink, on: colors.paper, size: fontSize.xxxl },
  { where: 'text title on paper', text: colors.ink, on: colors.paper, size: fontSize.xxl },
  { where: 'text body on paper', text: colors.ink, on: colors.paper, size: fontSize.md },
  { where: 'text body on card', text: colors.ink, on: colors.paperRaised, size: fontSize.md },
  { where: 'text caption on paper', text: colors.inkSoft, on: colors.paper, size: fontSize.xs },
  {
    where: 'text caption on card',
    text: colors.inkSoft,
    on: colors.paperRaised,
    size: fontSize.xs,
  },
  {
    where: 'text sectionCaption on paper',
    text: colors.inkSoft,
    on: colors.paper,
    size: fontSize.sm,
  },
  {
    where: 'text overline on paper',
    text: colors.inkSoft,
    on: colors.paper,
    size: fontSize.xs,
    bold: true,
  },

  // ------------------------------------------------------ ui/atoms/button
  {
    where: 'button primary',
    text: colors.onDark,
    on: colors.forest,
    size: fontSize.md,
    bold: true,
  },
  {
    where: 'button secondary',
    text: colors.ink,
    on: colors.paperRaised,
    size: fontSize.md,
    bold: true,
  },
  { where: 'button ghost', text: colors.forest, on: colors.paper, size: fontSize.md, bold: true },
  {
    where: 'button danger',
    text: colors.onDark,
    on: colors.terracottaDeep,
    size: fontSize.md,
    bold: true,
  },

  // -------------------------------------------------------- ui/atoms/chip
  { where: 'chip neutral idle', text: colors.ink, on: colors.paperRaised, size: fontSize.sm },
  { where: 'chip neutral active', text: colors.onDark, on: colors.forest, size: fontSize.sm },
  { where: 'chip sage idle', text: colors.forest, on: colors.sage100, size: fontSize.sm },
  { where: 'chip sage active', text: colors.onDark, on: colors.sage800, size: fontSize.sm },
  { where: 'chip teal idle', text: colors.ink, on: colors.teal100, size: fontSize.sm },
  { where: 'chip teal active', text: colors.onDark, on: colors.teal700, size: fontSize.sm },
  { where: 'chip marigold idle', text: MARIGOLD_INK, on: MARIGOLD_TINT, size: fontSize.sm },
  { where: 'chip marigold active', text: colors.ink, on: colors.marigold, size: fontSize.sm },
  { where: 'chip terracotta idle', text: TERRACOTTA_INK, on: TERRACOTTA_TINT, size: fontSize.sm },
  {
    where: 'chip terracotta active',
    text: colors.onDark,
    on: colors.terracottaDeep,
    size: fontSize.sm,
  },

  // -------------------------------------------------- ui/atoms/text-field
  { where: 'text-field label', text: colors.inkSoft, on: colors.paper, size: fontSize.sm },
  { where: 'text-field value', text: colors.ink, on: colors.paperRaised, size: fontSize.md },
  {
    where: 'text-field placeholder',
    text: colors.inkSoft,
    on: colors.paperRaised,
    size: fontSize.md,
  },
  { where: 'text-field hint', text: colors.inkSoft, on: colors.paper, size: fontSize.xs },
  {
    where: 'text-field error',
    text: colors.terracottaDeep,
    on: colors.paper,
    size: fontSize.xs,
  },

  // ------------------------------------------------- ui/atoms/points-badge
  { where: 'points-badge marigold', text: MARIGOLD_INK, on: MARIGOLD_TINT, size: fontSize.xs },
  { where: 'points-badge sage', text: colors.forest, on: colors.sage100, size: fontSize.xs },
  // `quiet` is transparent, so it takes whichever surface it is dropped on.
  {
    where: 'points-badge quiet on card',
    text: colors.inkSoft,
    on: colors.paperRaised,
    size: fontSize.xs,
  },
  {
    where: 'points-badge quiet on paper',
    text: colors.inkSoft,
    on: colors.paper,
    size: fontSize.xs,
  },

  // ------------------------------------------------- ui/molecules/toast
  { where: 'toast neutral', text: colors.paper, on: colors.ink, size: fontSize.md },
  { where: 'toast success', text: colors.onDark, on: colors.forest, size: fontSize.md },
  { where: 'toast danger', text: colors.onDark, on: colors.terracottaDeep, size: fontSize.md },

  // ------------------------------------------ ui/molecules/inline-notice
  { where: 'notice info', text: TEAL_INK, on: colors.teal100, size: fontSize.md },
  { where: 'notice success', text: colors.forest, on: colors.sage100, size: fontSize.md },
  { where: 'notice warning', text: MARIGOLD_INK, on: MARIGOLD_TINT, size: fontSize.md },
  { where: 'notice danger', text: TERRACOTTA_INK, on: TERRACOTTA_TINT, size: fontSize.md },

  // ----------------------------------------------- ui/molecules/list-row
  { where: 'list-row title', text: colors.ink, on: colors.paperRaised, size: fontSize.md },
  { where: 'list-row subtitle', text: colors.inkSoft, on: colors.paperRaised, size: fontSize.xs },

  // ---------------------------------------------- ui/organisms/tab-bar
  { where: 'tab-bar active label', text: colors.forest, on: colors.paperRaised, size: fontSize.xs },
  {
    where: 'tab-bar inactive label',
    text: colors.inkSoft,
    on: colors.paperRaised,
    size: fontSize.xs,
  },

  // ------------------------------------------------- ui/organisms/sheet
  { where: 'sheet title', text: colors.ink, on: colors.paperRaised, size: fontSize.xl },
  { where: 'sheet caption', text: colors.inkSoft, on: colors.paperRaised, size: fontSize.sm },
];

/** WCAG 1.4.3: 3:1 once text is large, 4.5:1 otherwise. */
function requiredFor(pair: Pair): number {
  const large =
    pair.size >= LARGE_TEXT_SIZE || (pair.bold === true && pair.size >= LARGE_BOLD_TEXT_SIZE);
  return large ? MIN_LARGE_TEXT_CONTRAST : MIN_TEXT_CONTRAST;
}

describe('every text pair the UI paints', () => {
  it.each(PAIRS)('$where clears its WCAG threshold', (pair) => {
    const ratio = contrastRatio(pair.text, pair.on);

    expect(
      Number(ratio.toFixed(2)),
      `${pair.where}: ${pair.text} on ${pair.on} at ${pair.size}px`,
    ).toBeGreaterThanOrEqual(requiredFor(pair));
  });

  it('never actually leans on the relaxed large-text threshold', () => {
    // Worth stating rather than implying: nothing in the product is legible
    // only because it happens to be set large. Every pair above clears 4.5:1,
    // so shrinking a variant cannot silently break one.
    const relying = PAIRS.filter((pair) => contrastRatio(pair.text, pair.on) < MIN_TEXT_CONTRAST);

    expect(relying.map((pair) => pair.where)).toEqual([]);
  });
});

describe('avatar initials', () => {
  it.each(memberAvatarColors)('read on %s, whichever ink that takes', (background) => {
    // The `sm` avatar sets them at 12 px, so the strict threshold applies to
    // all three sizes.
    expect(
      Number(contrastRatio(avatarInkFor(background), background).toFixed(2)),
    ).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
  });

  it('picks paper on the deep hues and ink on the light ones', () => {
    expect(avatarInkFor('#5B7035')).toBe(colors.onDark);
    expect(avatarInkFor('#E39A3B')).toBe(colors.ink);
    expect(avatarInkFor('#BA9970')).toBe(colors.ink);
  });
});

describe('contrastRatio', () => {
  it('agrees with the two ends of the scale', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
    expect(contrastRatio('#123456', '#123456')).toBeCloseTo(1, 5);
  });

  it('is symmetric and understands the short form', () => {
    expect(contrastRatio('#FFF', '#000')).toBeCloseTo(contrastRatio('#000000', '#FFFFFF'), 5);
  });
});
