import type { FairnessLabel } from '@homy/domain';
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
  const radius = Math.max(STROKE, width / 2 - STROKE);
  const center = width / 2;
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
      <Svg width={width} height={height}>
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
    gap: spacing.sm,
  },
  readout: {
    alignItems: 'center',
    // The arc's own ends sit at its centre line, leaving a natural shelf.
    marginTop: -spacing.xl,
    gap: 2,
  },
});
