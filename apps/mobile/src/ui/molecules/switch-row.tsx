import type { ReactElement } from 'react';
import { Platform, StyleSheet, Switch, View } from 'react-native';
import { borderWidth, colors, MIN_TOUCH_TARGET, radius, spacing } from '../../design/tokens';
import { PressableScale } from '../atoms/pressable-scale';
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
 * The whole web build renders `Switch` as an `<input type="checkbox">` that
 * sits on top of the track it draws. Here the row itself is the control, so
 * that input must not be a second one: it is a picture of the state, taking no
 * pointer (the tap belongs to the row underneath it) and, on web, `disabled`
 * so it is not a tab stop inside a subtree screen readers are told to ignore.
 *
 * `disabled` is safe for the colours: react-native-web keeps an explicitly
 * given `trackColor`, and `activeThumbColor` keeps the thumb — a prop it owns
 * and React Native's own typings do not have, which is why it travels in this
 * web-only object rather than as an attribute.
 */
const DECORATIVE_SWITCH =
  Platform.OS === 'web' ? { disabled: true, activeThumbColor: colors.paperRaised } : null;

/**
 * One switched setting on its own line: "show on Home", "remind me", and every
 * notification preference.
 *
 * The row is one accessibility node with the switch role *and* the press
 * handler, so a reader announces "Show on Home, switch, on", a keyboard can
 * activate it, and a tap anywhere along the line toggles it — the label, the
 * subtitle and the switch are one target, not a caption beside a small control.
 * `Switch` keeps its platform look because that is the shape people recognise;
 * only the track is tinted.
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
    <PressableScale
      style={styles.row}
      testID={testID}
      accessibilityRole="switch"
      accessibilityLabel={subtitle === undefined ? title : `${title}, ${subtitle}`}
      accessibilityState={{ checked: value, disabled }}
      disabled={disabled}
      onPress={() => onValueChange(!value)}
      haptic="light"
    >
      <View style={styles.text}>
        <Text variant="bodyStrong">{title}</Text>
        {subtitle === undefined ? null : <Text variant="caption">{subtitle}</Text>}
      </View>
      {/*
       * The row above carries the label, the state and the press; the control
       * inside it must not be a second, unlabelled focus stop — nor a second
       * toggle, which on the web build is exactly what a nested control is.
       */}
      {/*
       * `aria-hidden` as well as the two native props: react-native-web 0.21
       * reads only the `aria-*` ones, and the control it renders is an
       * `<input role="switch">` — without this the row is announced twice, the
       * second time unlabelled.
       */}
      <View
        style={styles.control}
        aria-hidden
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <Switch
          {...DECORATIVE_SWITCH}
          value={value}
          disabled={disabled || DECORATIVE_SWITCH !== null}
          trackColor={{ false: colors.borderStrong, true: colors.sage500 }}
          thumbColor={colors.paperRaised}
        />
      </View>
    </PressableScale>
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
  control: {
    // In the style rather than as a prop, which is deprecated: the switch is a
    // picture, and the press underneath it belongs to the row.
    pointerEvents: 'none',
  },
});
