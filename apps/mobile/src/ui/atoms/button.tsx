import type { ReactElement } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import {
  borderWidth,
  colors,
  MIN_TOUCH_TARGET,
  radius,
  shadows,
  spacing,
} from '../../design/tokens';
import type { Icon } from '../icons/registry';
import { PressableScale } from './pressable-scale';
import { Text } from './text';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'md' | 'lg';

export interface ButtonProps {
  readonly label: string;
  readonly onPress?: () => void;
  readonly variant?: ButtonVariant;
  readonly size?: ButtonSize;
  readonly disabled?: boolean;
  readonly loading?: boolean;
  readonly icon?: Icon;
  readonly fullWidth?: boolean;
  /**
   * Drops the horizontal padding, so the icon starts where the button's own box
   * starts. For a `ghost` link that has to line up with the content inset
   * around it — `BackLink` is the one caller — and never for a filled variant,
   * whose padding is most of what makes it look like a button.
   */
  readonly flush?: boolean;
  /** Defaults to the label; override when the label alone is not a sentence. */
  readonly accessibilityLabel?: string;
  readonly accessibilityHint?: string;
  readonly testID?: string;
}

interface VariantStyle {
  readonly background: string;
  readonly border: string;
  readonly content: string;
  readonly shadow: keyof typeof shadows;
}

const VARIANTS: Readonly<Record<ButtonVariant, VariantStyle>> = {
  /** Forest on paper: 8.6:1 for the label, the strongest thing on the screen. */
  primary: {
    background: colors.forest,
    border: colors.forest,
    content: colors.onDark,
    shadow: 'raised',
  },
  /** An outlined jar label: warm border, paper fill. */
  secondary: {
    background: colors.paperRaised,
    border: colors.borderStrong,
    content: colors.ink,
    shadow: 'soft',
  },
  ghost: {
    background: 'transparent',
    border: 'transparent',
    content: colors.forest,
    shadow: 'none',
  },
  /** The deep terracotta, not the painted one: a label rides on this fill. */
  danger: {
    background: colors.terracottaDeep,
    border: colors.terracottaDeep,
    content: colors.onDark,
    shadow: 'raised',
  },
};

const SIZES: Readonly<Record<ButtonSize, { height: number; paddingHorizontal: number }>> = {
  md: { height: MIN_TOUCH_TARGET, paddingHorizontal: spacing.lg },
  lg: { height: 56, paddingHorizontal: spacing.xl },
};

/**
 * Four intents, no more (spec §6). `loading` keeps the label in place and swaps
 * the icon slot for a spinner, so the button does not resize mid-press and the
 * label still tells a screen reader what is happening.
 */
export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  disabled = false,
  loading = false,
  icon: IconComponent,
  fullWidth = false,
  flush = false,
  accessibilityLabel,
  accessibilityHint,
  testID,
}: ButtonProps): ReactElement {
  const palette = VARIANTS[variant];
  const metrics = SIZES[size];
  // A loading button must not fire again, but it is not *disabled*: the
  // distinction matters to a screen reader, which says "busy", not "dimmed".
  const inactive = disabled || loading;

  return (
    <PressableScale
      testID={testID}
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      accessibilityRole="button"
      disabled={inactive}
      onPress={loading ? undefined : onPress}
      haptic={variant === 'danger' ? 'medium' : 'light'}
      style={[
        styles.base,
        shadows[palette.shadow],
        {
          height: metrics.height,
          paddingHorizontal: flush ? 0 : metrics.paddingHorizontal,
          backgroundColor: palette.background,
          borderColor: palette.border,
        },
        fullWidth ? styles.fullWidth : null,
      ]}
    >
      <View style={styles.content} accessibilityElementsHidden importantForAccessibility="no">
        {loading ? (
          <ActivityIndicator size="small" color={palette.content} />
        ) : IconComponent !== undefined ? (
          <IconComponent
            size={20}
            weight="duotone"
            color={palette.content}
            duotoneColor={palette.content}
            duotoneOpacity={0.3}
          />
        ) : null}
        <Text variant="button" style={{ color: palette.content }} numberOfLines={1}>
          {label}
        </Text>
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: radius.md,
    borderWidth: borderWidth.hairline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fullWidth: {
    alignSelf: 'stretch',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
});
