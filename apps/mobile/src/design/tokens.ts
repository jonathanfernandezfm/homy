import { betterTextColor } from './contrast';

/**
 * The whole visual vocabulary of Hofy, in one file (spec §6, "cozy apothecary").
 *
 * Nothing below is computed at runtime: these are the literal values a designer
 * agreed to, so that a component never invents a colour, a corner or a gap. If
 * a screen needs a value that is not here, the value is missing from the design,
 * not from the screen.
 *
 * A few of them come in two strengths. The named hue is the painted one — it
 * fills tiles, draws borders, tints icons and colours charts, and it keeps the
 * exact value the design agreed on. Beside it sits a deeper `…Deep`/`…800`
 * sibling for the one job the painted hue cannot do: carrying text. Mid-tone
 * colours are the classic failure of a warm palette — too dark for ink, too
 * light for paper — and spec §6 asks for 4.5:1 on every label.
 * `test/contrast.test.ts` holds the whole table to that number.
 */

/* ------------------------------------------------------------------ colour */

export const colors = {
  /** Warm page background — aged paper, never pure white. */
  paper: '#F7F1DF',
  /** Cards and sheets lifted off the paper. */
  paperRaised: '#FCF8EC',

  sage100: '#E4ECCB',
  sage300: '#C5D59A',
  sage500: '#9DB562',
  sage700: '#6E8740',
  /** `sage700` deepened until paper-coloured text on it clears 4.5:1 (4.88). */
  sage800: '#5B7035',
  /** Primary: buttons, active tabs, accents on light. */
  forest: '#3F5426',

  teal100: '#D6E8E4',
  teal300: '#A6CDC6',
  teal600: '#3A7B7E',
  /** `teal600` deepened for the same reason (4.87 under `onDark`). */
  teal700: '#367274',

  /** Highlight; points are always this colour. */
  marigold: '#E39A3B',
  /** Danger and overdue. Also the drawn mascot's bow, before she was painted. */
  terracotta: '#D2573A',
  /**
   * The one that carries words: danger buttons, danger toasts, the selected
   * danger chip, and error text on paper — 4.91:1 both ways. `terracotta`
   * itself stays exactly as the design drew it, on borders.
   */
  terracottaDeep: '#AF4830',

  ink: '#2C3527',
  inkSoft: '#5C6754',
  inkFaint: '#8E977F',

  /**
   * Near-black. It was the drawn mascot's coat; the painted cats brought their
   * own fur, so what is left of it is the scanner's surround (`scan-frame.tsx`),
   * the one place in Hofy that wants a colour darker than `ink`.
   */
  cat: '#1E2320',

  /** Hairlines: a warm border rather than a grey one. */
  border: '#E2D9BF',
  borderStrong: '#CFC3A2',
  /** Scrims behind sheets and modals. */
  scrim: 'rgba(44, 53, 39, 0.38)',
  /**
   * A veil of `paperRaised` over something that is busy — the quick-log tile
   * while its log is in flight. Translucent on purpose: the tile underneath is
   * what was tapped, and replacing it outright makes the grid jump.
   */
  paperVeil: 'rgba(252, 248, 236, 0.72)',
  /** Text and icons drawn on top of forest/sage700 fills. */
  onDark: '#F7F1DF',
} as const;

export type ColorToken = keyof typeof colors;

/**
 * Six cozy hues for avatars and charts, in the order members are assigned them.
 * Charts pair every colour with a label, so nothing depends on telling two of
 * these apart (spec §6, accessibility).
 */
export const memberColors = [
  '#6E8740',
  '#3A7B7E',
  '#E39A3B',
  '#D2573A',
  '#8B6FA8',
  '#B08A5A',
] as const;

export type MemberColor = (typeof memberColors)[number];

/**
 * The same six hues, adjusted for the one place a member colour has to carry
 * text: the initials in an avatar, which are 12 px on a `sm` one. None of the
 * painted six can do that — they are mid-tones, and at 4.31:1 the best of them
 * still misses 4.5. So each is pushed the way its own lightness was already
 * leaning: the cool four go deeper and take paper-coloured initials, the two
 * warm ones stay light and take ink.
 *
 * Charts and legends keep `memberColors`: a bar is not text, the hue is the
 * same family, and pairing a chart colour with a label is spec §6's rule
 * anyway. `avatarInkFor` picks the initials colour by computing the ratio, so
 * an avatar handed some other colour still gets the legible one of the two.
 */
export const memberAvatarColors = [
  /** `sage700` → `sage800`. */
  '#5B7035',
  /** `teal600` → `teal700`. */
  '#367274',
  /** `marigold`, unchanged: it already carries `ink` at 5.44:1. */
  '#E39A3B',
  /** `terracotta` → `terracottaDeep`. */
  '#AF4830',
  /** Plum, deepened to 4.87:1 under `onDark`. */
  '#775F8F',
  /** Sand, lightened to 4.79:1 under `ink`, the way marigold already is. */
  '#BA9970',
] as const;

export type MemberAvatarColor = (typeof memberAvatarColors)[number];

/** Which of the six a person is, from a stable seed (their membership id). */
function memberColorIndex(seed: string): number {
  let hash = 0;
  for (let index = 0; index < seed.length; index += 1) {
    hash = (hash * 31 + seed.charCodeAt(index)) >>> 0;
  }
  return hash % memberColors.length;
}

/** Deterministic per-member colour: the same person keeps the same hue. */
export function memberColorFor(seed: string): MemberColor {
  const picked = memberColors[memberColorIndex(seed)];
  // `noUncheckedIndexedAccess` cannot see that the modulo is in range.
  return picked ?? memberColors[0];
}

/** The avatar fill for that same person; index-aligned with `memberColorFor`. */
export function memberAvatarColorFor(seed: string): MemberAvatarColor {
  const picked = memberAvatarColors[memberColorIndex(seed)];
  return picked ?? memberAvatarColors[0];
}

/**
 * The initials colour to draw on an avatar fill: paper on the deep hues, ink
 * on the light ones, decided by the ratio rather than by a list that could
 * drift away from the colours it describes.
 */
export function avatarInkFor(background: string): string {
  return betterTextColor(background, colors.onDark, colors.ink);
}

/**
 * Tints the squircle chore tiles cycle through, so a grid of them reads as a
 * painted set rather than a table. `sage700` carries a light icon.
 */
export const tileTints = ['sage100', 'sage300', 'teal100', 'paperRaised', 'sage700'] as const;

export type TileTint = (typeof tileTints)[number];

/** Tints dark enough that the icon on them must flip to paper. */
const DARK_TILE_TINTS: readonly TileTint[] = ['sage700'];

export function isDarkTile(tint: TileTint): boolean {
  return DARK_TILE_TINTS.includes(tint);
}

/** The tint at a given position in a grid; wraps. */
export function tileTintAt(index: number): TileTint {
  const tint = tileTints[((index % tileTints.length) + tileTints.length) % tileTints.length];
  return tint ?? tileTints[0];
}

/* ------------------------------------------------------------------- shape */

/** Three corners only: chips and inputs, cards, squircle tiles and sheets. */
export const radius = {
  sm: 12,
  md: 20,
  lg: 28,
  /** Avatars and the scan FAB. */
  full: 999,
} as const;

export type RadiusToken = keyof typeof radius;

/** A 4-point rhythm; `xs` is the only half-step. */
export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const;

export type SpacingToken = keyof typeof spacing;

/** Everything a finger can hit is at least this tall (spec §6). */
export const MIN_TOUCH_TARGET = 48;

/** Squircle chore tiles are 72–88 px; the grid picks within that. */
export const tileSize = { sm: 56, md: 72, lg: 88 } as const;

export type TileSize = keyof typeof tileSize;

export const borderWidth = { hairline: 1, thick: 2 } as const;

/* ------------------------------------------------------------ type ramp */

/** 12 · 14 · 16 · 20 · 24 · 32 · 40 (spec §6). */
export const fontSize = {
  xs: 12,
  sm: 14,
  md: 16,
  lg: 20,
  xl: 24,
  xxl: 32,
  xxxl: 40,
} as const;

export type FontSizeToken = keyof typeof fontSize;

/** Generous leading: this is a calm app, not a dashboard. */
export const lineHeight = {
  xs: 16,
  sm: 20,
  md: 24,
  lg: 28,
  xl: 32,
  xxl: 40,
  xxxl: 48,
} as const;

/* ----------------------------------------------------------------- shadow */

/**
 * Warm, low-contrast shadows. React Native wants `shadow*` on iOS/web and
 * `elevation` on Android, so both are declared and the platform ignores one.
 */
export interface ShadowToken {
  readonly shadowColor: string;
  readonly shadowOffset: { readonly width: number; readonly height: number };
  readonly shadowOpacity: number;
  readonly shadowRadius: number;
  readonly elevation: number;
}

const SHADOW_COLOR = '#5C4A22';

export const shadows: Readonly<Record<'none' | 'soft' | 'raised' | 'floating', ShadowToken>> = {
  none: {
    shadowColor: SHADOW_COLOR,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0,
    shadowRadius: 0,
    elevation: 0,
  },
  /** Cards resting on the paper. */
  soft: {
    shadowColor: SHADOW_COLOR,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 2,
  },
  /** Tiles and anything that can be pressed. */
  raised: {
    shadowColor: SHADOW_COLOR,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 14,
    elevation: 5,
  },
  /** Sheets, the scan FAB, toasts. */
  floating: {
    shadowColor: SHADOW_COLOR,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.16,
    shadowRadius: 24,
    elevation: 12,
  },
};

export type ShadowName = keyof typeof shadows;

/** Opacity of the paper-grain overlay drawn over every screen background. */
export const PAPER_GRAIN_OPACITY = 0.06;

/** What a disabled control fades to. */
export const DISABLED_OPACITY = 0.45;
