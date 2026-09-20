import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { borderWidth, colors, radius, spacing } from '../../design/tokens';
import { Text } from '../atoms/text';

export interface ChartLegendEntry {
  readonly key: string;
  readonly label: string;
  readonly color: string;
}

export interface ChartLegendProps {
  readonly entries: readonly ChartLegendEntry[];
  /** Announced as one node: "Colours: Ana, Luis, Mía". */
  readonly accessibilityLabel: string;
  readonly testID?: string;
}

const SWATCH = 12;

/**
 * The key to every chart on the screen: a swatch, a name.
 *
 * It exists because spec §6 forbids colour-only encoding, and a legend is the
 * cheapest way to keep that promise for a chart whose marks cannot each carry
 * a label. The charts beside it are also described in full by their own
 * accessibility labels, so this is drawn for the eye and read out once, as a
 * plain list of who is in the picture.
 */
export function ChartLegend({
  entries,
  accessibilityLabel,
  testID,
}: ChartLegendProps): ReactElement {
  return (
    <View
      testID={testID}
      accessible
      accessibilityRole="text"
      accessibilityLabel={accessibilityLabel}
      style={styles.row}
    >
      {entries.map((entry) => (
        <View key={entry.key} style={styles.entry}>
          <View style={[styles.swatch, { backgroundColor: entry.color }]} />
          <Text variant="caption" numberOfLines={1}>
            {entry.label}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
    alignSelf: 'stretch',
  },
  entry: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  swatch: {
    width: SWATCH,
    height: SWATCH,
    borderRadius: radius.sm / 2,
    borderWidth: borderWidth.hairline,
    borderColor: colors.border,
  },
});
