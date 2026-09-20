import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { borderWidth, colors, MIN_TOUCH_TARGET, radius, spacing } from '../../design/tokens';
import { PressableScale } from '../atoms/pressable-scale';
import { Text } from '../atoms/text';

export interface StepperProps {
  readonly label?: string;
  /** Already worded by the caller: "every 3 days", not a bare number. */
  readonly value: number;
  readonly valueLabel: string;
  /**
   * The *delta*, not the new value. A stepper that hands back `value + step`
   * computes it from the render that was on screen, so two presses landing in
   * one React batch both start from the same number and the second undoes the
   * first. A delta lets the owner of the state apply it to whatever the state
   * actually is.
   */
  readonly onStep: (delta: number) => void;
  readonly min: number;
  readonly max: number;
  readonly step?: number;
  readonly decrementLabel: string;
  readonly incrementLabel: string;
  readonly testID?: string;
}

/**
 * Minus, a number, plus — for "every N days", which is the one number in the
 * editor that is genuinely open-ended.
 *
 * A text field would be the obvious alternative and is the wrong one: it opens
 * a keyboard over the form, accepts "seven" and "3.5", and has to be validated
 * on every keystroke. Two buttons cannot produce a value the domain refuses,
 * which is why `min` and `max` are required rather than optional.
 */
export function Stepper({
  label,
  value,
  valueLabel,
  onStep,
  min,
  max,
  step = 1,
  decrementLabel,
  incrementLabel,
  testID,
}: StepperProps): ReactElement {
  const canDecrement = value > min;
  const canIncrement = value < max;

  return (
    <View style={styles.group} testID={testID}>
      {label === undefined ? null : <Text variant="label">{label}</Text>}
      <View style={styles.row}>
        <PressableScale
          accessibilityLabel={decrementLabel}
          accessibilityRole="button"
          disabled={!canDecrement}
          onPress={() => onStep(-step)}
          haptic="light"
          style={styles.button}
          testID={testID === undefined ? undefined : `${testID}-minus`}
        >
          <Text variant="heading">−</Text>
        </PressableScale>

        {/* One node for the reader: the buttons announce themselves, and the
            number between them is the thing they are changing. */}
        <View style={styles.readout} accessible accessibilityLabel={valueLabel}>
          <Text variant="numeralSmall" align="center" testID={`${testID ?? 'stepper'}-value`}>
            {valueLabel}
          </Text>
        </View>

        <PressableScale
          accessibilityLabel={incrementLabel}
          accessibilityRole="button"
          disabled={!canIncrement}
          onPress={() => onStep(step)}
          haptic="light"
          style={styles.button}
          testID={testID === undefined ? undefined : `${testID}-plus`}
        >
          <Text variant="heading">+</Text>
        </PressableScale>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  group: {
    gap: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  button: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.sm,
    borderWidth: borderWidth.hairline,
    borderColor: colors.border,
    backgroundColor: colors.paperRaised,
  },
  readout: {
    flex: 1,
    minHeight: MIN_TOUCH_TARGET,
    justifyContent: 'center',
  },
});
