import type { ReactElement } from 'react';
import { type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';
import { borderWidth, colors, fontSize, radius, spacing } from '../../design/tokens';
import { fontFamilies } from '../../design/typography';
import { Text } from './text';

export type PointsBadgeSize = 'sm' | 'md' | 'lg';
export type PointsBadgeTone = 'marigold' | 'sage' | 'quiet';

export interface PointsBadgeProps {
  readonly points: number;
  /** Prefixes `+` — used for what a log just earned. */
  readonly signed?: boolean;
  readonly size?: PointsBadgeSize;
  readonly tone?: PointsBadgeTone;
  /** The whole thing, spelled out, for a screen reader: "12 points". */
  readonly accessibilityLabel: string;
  /** Layout overrides from the parent, e.g. `alignSelf` inside a row. */
  readonly style?: StyleProp<ViewStyle>;
  readonly testID?: string;
}

const SIZES: Readonly<Record<PointsBadgeSize, { font: number; padding: number }>> = {
  sm: { font: fontSize.xs, padding: spacing.xs },
  md: { font: fontSize.md, padding: spacing.sm },
  lg: { font: fontSize.xl, padding: spacing.md },
};

const TONES: Readonly<Record<PointsBadgeTone, { background: string; content: string }>> = {
  /** Points are marigold everywhere in the product (spec §6). */
  marigold: { background: '#F6E3C4', content: '#7A4F12' },
  sage: { background: colors.sage100, content: colors.forest },
  quiet: { background: 'transparent', content: colors.inkSoft },
};

/**
 * A number of points, always in the display face so a balance reads like a
 * figure in a ledger rather than a counter. The unit is carried by the
 * accessibility label, not by a "pts" that would be read out on every row.
 */
export function PointsBadge({
  points,
  signed = false,
  size = 'md',
  tone = 'marigold',
  accessibilityLabel,
  style,
  testID,
}: PointsBadgeProps): ReactElement {
  const metrics = SIZES[size];
  const palette = TONES[tone];
  const prefix = signed && points > 0 ? '+' : '';

  return (
    <View
      testID={testID}
      accessible
      accessibilityRole="text"
      accessibilityLabel={accessibilityLabel}
      style={[
        styles.base,
        {
          backgroundColor: palette.background,
          borderColor: tone === 'quiet' ? 'transparent' : palette.background,
          paddingHorizontal: metrics.padding + spacing.xs,
          paddingVertical: metrics.padding / 2,
        },
        style,
      ]}
    >
      <Text
        style={{
          fontFamily: fontFamilies.displayBold,
          fontSize: metrics.font,
          lineHeight: Math.round(metrics.font * 1.3),
          color: palette.content,
        }}
        accessibilityElementsHidden
        importantForAccessibility="no"
      >
        {`${prefix}${points}`}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: radius.full,
    borderWidth: borderWidth.hairline,
    alignSelf: 'flex-start',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
