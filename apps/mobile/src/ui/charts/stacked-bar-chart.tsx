import type { ReactElement } from 'react';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Line, Rect, Text as SvgText } from 'react-native-svg';
import { borderWidth, colors, spacing } from '../../design/tokens';
import { fontFamilies } from '../../design/typography';
import {
  type AxisScale,
  axisLabelIndexes,
  type StackBucket,
  stackedColumns,
} from '../../features/stats/chart-geometry';
import { Text } from '../atoms/text';

export interface StackedBarChartProps {
  readonly buckets: readonly StackBucket[];
  /** The colour of one member's slice. Paired with a legend by the caller. */
  readonly colorFor: (key: string) => string;
  /** One label per bucket; the chart decides how many of them fit. */
  readonly bucketLabels: readonly string[];
  readonly axis: AxisScale;
  /** What the top gridline means, in words: "6 a day, at most". */
  readonly axisLabel: string;
  /**
   * The chart in words, numbers included. Required: a bar chart says nothing at
   * all to a screen reader, and "chart" as a label is worse than silence
   * (spec §6).
   */
  readonly accessibilityLabel: string;
  readonly width: number;
  readonly height?: number;
  readonly emptyLabel?: string;
  readonly testID?: string;
}

const DEFAULT_HEIGHT = 150;
const AXIS_ROW_HEIGHT = 18;
const MAX_TICK_LABELS = 5;
const TICK_FONT_SIZE = 10;

/**
 * The household's week or month as stacked columns, one segment per person.
 *
 * Hand-built on `react-native-svg` (spec §2) over the geometry in
 * `features/stats/chart-geometry.ts`, which is where every number here comes
 * from. This file only turns those numbers into elements, which is why it has
 * no arithmetic worth testing and the geometry has no rendering worth mocking.
 *
 * Three rules from spec §6 shape what is drawn:
 *
 * - **Never colour alone.** Every segment's colour also appears in the legend
 *   beside a name, and the whole chart is repeated as a sentence for anybody
 *   who cannot see it.
 * - **The frame is honest.** The top gridline is a rounded number *above* the
 *   tallest column and is labelled with what it means, so a full-height bar is
 *   never mistaken for a clipped one.
 * - **Empty buckets keep their place.** A month with a quiet Tuesday should look
 *   like a month with a quiet Tuesday.
 *
 * The whole drawing is one accessibility node. Thirty columns would otherwise be
 * thirty focus stops that each say nothing.
 */
export function StackedBarChart({
  buckets,
  colorFor,
  bucketLabels,
  axis,
  axisLabel,
  accessibilityLabel,
  width,
  height = DEFAULT_HEIGHT,
  emptyLabel,
  testID,
}: StackedBarChartProps): ReactElement {
  const plotWidth = Math.max(0, width);
  const columns = useMemo(
    () => stackedColumns(buckets, { width: plotWidth, height, max: axis.max }),
    [axis.max, buckets, height, plotWidth],
  );

  const labelIndexes = useMemo(
    () => axisLabelIndexes(buckets.length, MAX_TICK_LABELS),
    [buckets.length],
  );

  const anything = columns.some((column) => column.total > 0);

  return (
    <View testID={testID} style={styles.wrapper}>
      <Text variant="caption">{axisLabel}</Text>
      <View accessible accessibilityRole="image" accessibilityLabel={accessibilityLabel}>
        <Svg width={plotWidth} height={height + AXIS_ROW_HEIGHT}>
          {axis.ticks.map((tick) => {
            const y = height - (tick / axis.max) * height;
            return (
              <Line
                key={tick}
                x1={0}
                y1={y}
                x2={plotWidth}
                y2={y}
                stroke={tick === 0 ? colors.borderStrong : colors.border}
                strokeWidth={borderWidth.hairline}
              />
            );
          })}

          {columns.map((column) =>
            column.segments.map((segment) => (
              <Rect
                key={`${column.key}-${segment.key}`}
                x={column.x}
                y={segment.y}
                width={column.width}
                height={segment.height}
                fill={colorFor(segment.key)}
                // A hairline of paper between segments, so two people who
                // happen to share a hue are still two people.
                stroke={colors.paperRaised}
                strokeWidth={column.width > 4 ? borderWidth.hairline : 0}
              />
            )),
          )}

          {labelIndexes.map((index, position) => {
            const column = columns[index];
            const label = bucketLabels[index];
            if (column === undefined || label === undefined) return null;
            /*
             * The outermost labels hang off their own column rather than being
             * centred under it: a date centred on the first bar starts half a
             * word to the left of the plot and the card clips it, which is how
             * "31 Aug" became ": Aug". Anchoring them to the plot's own edges
             * keeps every label inside the frame at every width.
             */
            const first = position === 0;
            const last = position === labelIndexes.length - 1;
            return (
              <SvgText
                key={column.key}
                x={first ? 0 : last ? plotWidth : column.x + column.width / 2}
                y={height + AXIS_ROW_HEIGHT - 4}
                textAnchor={first ? 'start' : last ? 'end' : 'middle'}
                fontSize={TICK_FONT_SIZE}
                fontFamily={fontFamilies.body}
                fill={colors.inkSoft}
              >
                {label}
              </SvgText>
            );
          })}
        </Svg>
      </View>
      {!anything && emptyLabel !== undefined ? (
        <Text variant="caption" align="center">
          {emptyLabel}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: spacing.sm,
    alignSelf: 'stretch',
  },
});
