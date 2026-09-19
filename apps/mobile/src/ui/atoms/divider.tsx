import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { borderWidth, colors, spacing } from '../../design/tokens';
import { Text } from './text';

export interface DividerProps {
  /** Sets the rule into a line of small caps, like a chapter break. */
  readonly label?: string;
  readonly inset?: boolean;
  readonly testID?: string;
}

/**
 * A warm hairline. With a `label` it becomes the little centred rule used
 * between groups of chores; without one it is just a separator, and is hidden
 * from screen readers because a line is not information.
 */
export function Divider({ label, inset = false, testID }: DividerProps): ReactElement {
  if (label === undefined) {
    return (
      <View
        testID={testID}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[styles.rule, inset ? styles.inset : null]}
      />
    );
  }

  return (
    <View testID={testID} style={styles.labelled} accessibilityRole="header">
      <View style={styles.flexRule} importantForAccessibility="no" />
      <Text variant="overline">{label}</Text>
      <View style={styles.flexRule} importantForAccessibility="no" />
    </View>
  );
}

const styles = StyleSheet.create({
  rule: {
    height: borderWidth.hairline,
    backgroundColor: colors.border,
    alignSelf: 'stretch',
  },
  inset: {
    marginHorizontal: spacing.lg,
  },
  labelled: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    alignSelf: 'stretch',
  },
  flexRule: {
    flex: 1,
    height: borderWidth.hairline,
    backgroundColor: colors.border,
  },
});
