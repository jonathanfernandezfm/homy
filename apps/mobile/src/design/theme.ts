import {
  borderWidth,
  colors,
  fontSize,
  lineHeight,
  radius,
  shadows,
  spacing,
  tileSize,
} from './tokens';
import { fontFamilies, textVariants } from './typography';

/**
 * One object holding every token, for the places where passing a whole theme
 * reads better than importing eight names — the `/_design` gallery, a chart
 * that takes its palette as an argument, a future dark theme.
 *
 * The MVP has exactly one theme (spec §1: dark mode is roadmap), so this is a
 * constant rather than a React context: a context would suggest the value can
 * change, and nothing would ever change it.
 */
export const theme = {
  colors,
  spacing,
  radius,
  shadows,
  fontSize,
  lineHeight,
  fontFamilies,
  textVariants,
  borderWidth,
  tileSize,
} as const;

export type Theme = typeof theme;

/**
 * The palette React Navigation paints its own chrome with (headers, card
 * backgrounds, the flash between screens). Without it a push transition shows
 * React Navigation's default white, which on this paper background reads as a
 * flicker.
 */
export const navigationTheme = {
  dark: false,
  colors: {
    primary: colors.forest,
    background: colors.paper,
    card: colors.paperRaised,
    text: colors.ink,
    border: colors.border,
    notification: colors.terracotta,
  },
  fonts: {
    regular: { fontFamily: fontFamilies.body, fontWeight: '400' },
    medium: { fontFamily: fontFamilies.bodySemiBold, fontWeight: '600' },
    bold: { fontFamily: fontFamilies.bodyBold, fontWeight: '700' },
    heavy: { fontFamily: fontFamilies.displayBold, fontWeight: '700' },
  },
} as const;
