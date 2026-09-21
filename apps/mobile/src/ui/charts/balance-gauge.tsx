import type { FairnessLabel } from '@hofy/domain';
import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { colors, spacing } from '../../design/tokens';
import { gaugeArcPath } from '../../features/stats/chart-geometry';
import { Text } from '../atoms/text';

export interface BalanceGaugeProps {
  /** 0–100, or `null` when the household is too small or too quiet to judge. */
  readonly score: number | null;
  readonly band: FairnessLabel | null;
  /** The band in words — "In harmony". Always drawn, never implied by colour. */
  readonly label: string;
  /** The whole gauge as a sentence, numbers included. */
  readonly accessibilityLabel: string;
  readonly width: number;
  readonly testID?: string;
}

const STROKE = 14;
const SCORE_MAX = 100;

/**
 * A half dial drawn at the full width of a phone is 174 px tall with nothing
 * inside it, and the card around it becomes the tallest thing on the stats
 * screen for the sake of one two-digit number. Capped, the arc stays a dial
 * rather than becoming an arch, and the readout sits in its hollow where it
 * was always meant to.
 */
const MAX_WIDTH = 240;

/**
 * How evenly the house is carrying itself, as a half dial.
 *
 * The number and the band are written underneath in words, and the arc is the
 * decoration — not the other way round. That ordering is the point: spec §1
 * asks for "fairness without blame", and a dial whose needle sits in a red zone
 * is an accusation. The three bands come from `fairnessLabel` (spec §3.1), the
 * colours are the palette's own, and "Out of balance" is drawn in the deep
 * terracotta that carries text rather than the painted alarm red.
 *
 * A household of one, or one where nothing has been logged, has no balance to
 * show: the arc stays empty and the label says so plainly instead of drawing a
 * zero, which would read as "perfectly unfair".
 */
export function BalanceGauge({
  score,
  band,
  label,
  accessibilityLabel,
  width,
  testID,
}: BalanceGaugeProps): ReactElement {
  const size = Math.max(0, Math.min(width, MAX_WIDTH));
  const radius = Math.max(STROKE, size / 2 - STROKE);
  const center = size / 2;
  const height = radius + STROKE;
  const fraction = score === null ? 0 : score / SCORE_MAX;

  return (
    <View
      testID={testID}
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
      style={styles.wrapper}
    >
      {/*
       * The readout is laid over the dial rather than under it. A negative
       * margin would have done the same job and then reported a height shorter
       * than the arc it sits in — which the card's `overflow: hidden` would
       * have cropped the moment there was no score to draw.
       */}
      <View style={{ width: size, height }}>
        <Svg width={size} height={height}>
          <Path
            d={gaugeArcPath(center, radius + STROKE / 2, radius, 1)}
            stroke={colors.sage100}
            strokeWidth={STROKE}
            strokeLinecap="round"
            fill="none"
          />
          {score === null ? null : (
            <Path
              d={gaugeArcPath(center, radius + STROKE / 2, radius, fraction)}
              stroke={BAND_COLORS[band ?? 'in_harmony']}
              strokeWidth={STROKE}
              strokeLinecap="round"
              fill="none"
            />
          )}
        </Svg>
        <View
          style={styles.readout}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          {score === null ? null : <Text variant="numeral">{score}</Text>}
          <Text variant="label" align="center">
            {label}
          </Text>
        </View>
      </View>
    </View>
  );
}

/** The three bands, in the tokens that are legible at this weight of line. */
const BAND_COLORS: Readonly<Record<FairnessLabel, string>> = {
  in_harmony: colors.sage800,
  slightly_tilted: colors.marigold,
  out_of_balance: colors.terracottaDeep,
};

const styles = StyleSheet.create({
  wrapper: {
    alignItems: 'center',
    alignSelf: 'stretch',
  },
  readout: {
    // The arc's own ends sit at its centre line, leaving a natural shelf just
    // above them for the number and the band.
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: spacing.sm,
    alignItems: 'center',
    gap: 2,
    pointerEvents: 'none',
  },
});
