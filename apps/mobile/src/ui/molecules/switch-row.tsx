import type { ReactElement } from 'react';
import { StyleSheet, Switch, View } from 'react-native';
import { borderWidth, colors, MIN_TOUCH_TARGET, radius, spacing } from '../../design/tokens';
import { Text } from '../atoms/text';

export interface SwitchRowProps {
  readonly title: string;
  readonly subtitle?: string;
  readonly value: boolean;
  readonly onValueChange: (value: boolean) => void;
  readonly disabled?: boolean;
  readonly testID?: string;
}

/**
 * One switched setting on its own line: "show on Home", "remind me", and every
 * notification preference T12 will add.
 *
 * The whole row is one accessibility node with the switch role, so a reader
 * announces "Show on Home, switch, on" once instead of a label and then an
 * unlabelled control. `Switch` keeps its own colours because the platform
 * versions of it are what people recognise; only the track is tinted.
 */
export function SwitchRow({
  title,
  subtitle,
  value,
  onValueChange,
  disabled = false,
  testID,
}: SwitchRowProps): ReactElement {
  return (
    <View
      style={styles.row}
      testID={testID}
      accessible
      accessibilityRole="switch"
      accessibilityLabel={subtitle === undefined ? title : `${title}, ${subtitle}`}
      accessibilityState={{ checked: value, disabled }}
    >
      <View style={styles.text}>
        <Text variant="bodyStrong">{title}</Text>
        {subtitle === undefined ? null : <Text variant="caption">{subtitle}</Text>}
      </View>
      <Switch
        value={value}
        onValueChange={onValueChange}
        disabled={disabled}
        trackColor={{ false: colors.borderStrong, true: colors.sage500 }}
        thumbColor={colors.paperRaised}
        // The row above carries the label; the control inside it must not be a
        // second, unlabelled focus stop.
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: MIN_TOUCH_TARGET + spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.paperRaised,
    borderRadius: radius.sm,
    borderWidth: borderWidth.hairline,
    borderColor: colors.border,
    alignSelf: 'stretch',
  },
  text: {
    flex: 1,
    gap: 2,
  },
});
