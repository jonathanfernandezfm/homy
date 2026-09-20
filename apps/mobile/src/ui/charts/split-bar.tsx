import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { colors, radius } from '../../design/tokens';
import { splitWidths } from '../../features/stats/chart-geometry';

export interface SplitBarPart {
  readonly key: string;
  readonly value: number;
  readonly color: string;
}

export interface SplitBarProps {
  readonly parts: readonly SplitBarPart[];
  readonly width: number;
  readonly height?: number;
  /**
   * Hidden from the accessibility tree on purpose: a split bar is always drawn
   * beside a row that already names the chore and counts each share, so a second
   * node would be the same fact read twice.
   */
  readonly testID?: string;
}

const DEFAULT_HEIGHT = 8;

/**
 * One chore, split between the people who did it.
 *
 * Plain views rather than SVG: it is a row of rectangles, and the rounded ends
 * come free from `overflow: hidden` on the track. The widths come from
 * `splitWidths`, which uses largest-remainder rounding so three thirds actually
 * fill the bar — three rounded thirds do not.
 */
export function SplitBar({
  parts,
  width,
  height = DEFAULT_HEIGHT,
  testID,
}: SplitBarProps): ReactElement {
  const widths = splitWidths(
    parts.map((part) => part.value),
    width,
  );

  return (
    <View
      testID={testID}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.track, { width, height, borderRadius: height / 2 }]}
    >
      {parts.map((part, index) => {
        const partWidth = widths[index] ?? 0;
        if (partWidth <= 0) return null;
        return (
          <View key={part.key} style={{ width: partWidth, height, backgroundColor: part.color }} />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    backgroundColor: colors.sage100,
    overflow: 'hidden',
    borderRadius: radius.full,
  },
});
