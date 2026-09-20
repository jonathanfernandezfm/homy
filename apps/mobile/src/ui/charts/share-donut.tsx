import type { ReactElement, ReactNode } from 'react';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { borderWidth, colors } from '../../design/tokens';
import { type DonutInput, donutSlices } from '../../features/stats/chart-geometry';

export interface ShareDonutProps {
  readonly slices: readonly DonutInput[];
  readonly colorFor: (key: string) => string;
  readonly size: number;
  /** Thickness of the ring, as a fraction of the radius. */
  readonly thickness?: number;
  /** The whole thing in words and numbers — a ring is not readable otherwise. */
  readonly accessibilityLabel: string;
  /** Drawn in the hole: usually the total. */
  readonly children?: ReactNode;
  readonly testID?: string;
}

const DEFAULT_THICKNESS = 0.34;

/**
 * Who is carrying what, as a ring.
 *
 * A donut rather than a pie because the hole is useful: the household's total
 * goes in it, which turns the chart into a number as well as a shape. Slices run
 * clockwise from twelve o'clock in the screen's member order, so the biggest
 * share is always the first thing the eye meets at the top.
 *
 * One accessibility node carrying the numbers, like every chart here. The ring
 * itself is decoration for somebody who can see it; the sentence is the content.
 */
export function ShareDonut({
  slices,
  colorFor,
  size,
  thickness = DEFAULT_THICKNESS,
  accessibilityLabel,
  children,
  testID,
}: ShareDonutProps): ReactElement {
  const center = size / 2;
  const outerRadius = center - borderWidth.thick;
  const innerRadius = outerRadius * (1 - thickness);

  const wedges = useMemo(
    () => donutSlices(slices, { cx: center, cy: center, outerRadius, innerRadius }),
    [center, innerRadius, outerRadius, slices],
  );

  return (
    <View
      testID={testID}
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
      style={{ width: size, height: size }}
    >
      <Svg width={size} height={size}>
        {/* The empty ring, so a period with nothing in it still draws a shape
            rather than a hole in the card. */}
        <Circle
          cx={center}
          cy={center}
          r={(outerRadius + innerRadius) / 2}
          stroke={colors.sage100}
          strokeWidth={outerRadius - innerRadius}
          fill="none"
        />
        {wedges.map((wedge) => (
          <Path
            key={wedge.key}
            d={wedge.path}
            fill={colorFor(wedge.key)}
            stroke={colors.paperRaised}
            strokeWidth={borderWidth.hairline}
          />
        ))}
      </Svg>
      {children === undefined ? null : (
        <View
          style={styles.hole}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          {children}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  hole: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
