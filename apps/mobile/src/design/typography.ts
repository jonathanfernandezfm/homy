import {
  Nunito_400Regular,
  Nunito_400Regular_Italic,
  Nunito_600SemiBold,
  Nunito_700Bold,
} from '@expo-google-fonts/nunito';
import {
  PlayfairDisplay_400Regular_Italic,
  PlayfairDisplay_600SemiBold,
  PlayfairDisplay_700Bold,
} from '@expo-google-fonts/playfair-display';
import type { TextStyle } from 'react-native';
import { colors, fontSize, lineHeight } from './tokens';

/**
 * Two faces, used for two jobs (spec §6):
 *
 * - **Playfair Display** carries titles, numbers and the dictionary-style
 *   section headers, with its italic for the small caption line underneath.
 * - **Nunito** carries everything a person actually reads at length.
 *
 * The keys below are the strings React Native resolves at `fontFamily`, so they
 * must match the names the loader registers exactly.
 */
export const fontFamilies = {
  displaySemiBold: 'PlayfairDisplay_600SemiBold',
  displayBold: 'PlayfairDisplay_700Bold',
  displayItalic: 'PlayfairDisplay_400Regular_Italic',
  body: 'Nunito_400Regular',
  bodyItalic: 'Nunito_400Regular_Italic',
  bodySemiBold: 'Nunito_600SemiBold',
  bodyBold: 'Nunito_700Bold',
} as const;

/** Handed to `useFonts`; every family named above has to appear here. */
export const fontAssets = {
  PlayfairDisplay_600SemiBold,
  PlayfairDisplay_700Bold,
  PlayfairDisplay_400Regular_Italic,
  Nunito_400Regular,
  Nunito_400Regular_Italic,
  Nunito_600SemiBold,
  Nunito_700Bold,
} as const;

/**
 * Every text style the app is allowed to use. A component picks a variant; it
 * never picks a size and a weight separately, which is how type ramps rot.
 */
export type TextVariant =
  | 'display'
  | 'title'
  | 'heading'
  | 'sectionTitle'
  | 'sectionCaption'
  | 'body'
  | 'bodyStrong'
  | 'label'
  | 'caption'
  | 'numeral'
  | 'numeralSmall'
  | 'button'
  | 'overline';

export const textVariants: Readonly<Record<TextVariant, TextStyle>> = {
  /** The one-per-screen greeting or hero number. */
  display: {
    fontFamily: fontFamilies.displayBold,
    fontSize: fontSize.xxxl,
    lineHeight: lineHeight.xxxl,
    color: colors.ink,
  },
  title: {
    fontFamily: fontFamilies.displayBold,
    fontSize: fontSize.xxl,
    lineHeight: lineHeight.xxl,
    color: colors.ink,
  },
  heading: {
    fontFamily: fontFamilies.displaySemiBold,
    fontSize: fontSize.xl,
    lineHeight: lineHeight.xl,
    color: colors.ink,
  },
  /** The serif half of a dictionary-style section header. */
  sectionTitle: {
    fontFamily: fontFamilies.displaySemiBold,
    fontSize: fontSize.lg,
    lineHeight: lineHeight.lg,
    color: colors.ink,
  },
  /** The italic line under it, set like a phonetic gloss. */
  sectionCaption: {
    fontFamily: fontFamilies.displayItalic,
    fontSize: fontSize.sm,
    lineHeight: lineHeight.sm,
    color: colors.inkSoft,
  },
  body: {
    fontFamily: fontFamilies.body,
    fontSize: fontSize.md,
    lineHeight: lineHeight.md,
    color: colors.ink,
  },
  bodyStrong: {
    fontFamily: fontFamilies.bodySemiBold,
    fontSize: fontSize.md,
    lineHeight: lineHeight.md,
    color: colors.ink,
  },
  /** Field labels, tab labels, chips. */
  label: {
    fontFamily: fontFamilies.bodySemiBold,
    fontSize: fontSize.sm,
    lineHeight: lineHeight.sm,
    color: colors.ink,
  },
  caption: {
    fontFamily: fontFamilies.body,
    fontSize: fontSize.xs,
    lineHeight: lineHeight.xs,
    // `inkSoft` on paper is 5.6:1; `inkFaint` would not clear 4.5:1 at 12 px.
    color: colors.inkSoft,
  },
  /** Points, balances, counts — always serif, always tabular-feeling. */
  numeral: {
    fontFamily: fontFamilies.displayBold,
    fontSize: fontSize.xxl,
    lineHeight: lineHeight.xxl,
    color: colors.ink,
  },
  numeralSmall: {
    fontFamily: fontFamilies.displaySemiBold,
    fontSize: fontSize.md,
    lineHeight: lineHeight.md,
    color: colors.ink,
  },
  button: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: fontSize.md,
    lineHeight: lineHeight.md,
    color: colors.ink,
  },
  /** Small, spaced, upper-case: the label on a divider or a group of chips. */
  overline: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: fontSize.xs,
    lineHeight: lineHeight.xs,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    color: colors.inkSoft,
  },
};
