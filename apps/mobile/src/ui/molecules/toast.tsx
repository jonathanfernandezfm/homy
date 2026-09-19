import type { ReactElement } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { useMotion } from '../../design/motion';
import { borderWidth, colors, radius, shadows, spacing } from '../../design/tokens';
import { PressableScale } from '../atoms/pressable-scale';
import { Text } from '../atoms/text';
import { type Icon, uiIcons } from '../icons/registry';

export type ToastTone = 'neutral' | 'success' | 'danger';

export interface ToastProps {
  readonly message: string;
  readonly tone?: ToastTone;
  readonly icon?: Icon;
  /** The Undo affordance after a log (spec §6); optional everywhere else. */
  readonly actionLabel?: string;
  readonly onAction?: () => void;
  readonly testID?: string;
}

interface ToastPalette {
  readonly background: string;
  readonly content: string;
  readonly border: string;
  readonly icon: Icon;
}

const TONES: Readonly<Record<ToastTone, ToastPalette>> = {
  neutral: {
    background: colors.ink,
    content: colors.paper,
    border: colors.ink,
    icon: uiIcons.bell,
  },
  success: {
    background: colors.forest,
    content: colors.onDark,
    border: colors.forest,
    icon: uiIcons.check,
  },
  danger: {
    background: colors.terracottaDeep,
    content: colors.onDark,
    border: colors.terracottaDeep,
    icon: uiIcons.warning,
  },
};

/**
 * A transient message that floats above everything, with at most one action.
 * Presentational only: whoever renders it owns the timer, because how long
 * "Undo" lasts is a product rule (8 s, spec §6) and not a styling detail.
 *
 * Reduce-motion drops the slide-in; the toast simply appears.
 */
export function Toast({
  message,
  tone = 'neutral',
  icon,
  actionLabel,
  onAction,
  testID,
}: ToastProps): ReactElement {
  const motion = useMotion();
  const palette = TONES[tone];
  const IconComponent = icon ?? palette.icon;

  return (
    <Animated.View
      testID={testID}
      entering={motion.reduced ? undefined : FadeInDown.springify().damping(18)}
      exiting={motion.reduced ? undefined : FadeOutDown.duration(160)}
      accessible
      accessibilityRole="alert"
      accessibilityLiveRegion="assertive"
      accessibilityLabel={message}
      style={[
        styles.base,
        shadows.floating,
        { backgroundColor: palette.background, borderColor: palette.border },
      ]}
    >
      <IconComponent
        size={20}
        weight="duotone"
        color={palette.content}
        duotoneColor={palette.content}
      />
      <Text variant="bodyStrong" style={[styles.message, { color: palette.content }]}>
        {message}
      </Text>
      {actionLabel === undefined ? null : (
        <PressableScale
          accessibilityLabel={actionLabel}
          accessibilityRole="button"
          onPress={onAction}
          haptic="light"
          style={styles.action}
        >
          <Text variant="button" style={{ color: palette.content }}>
            {actionLabel}
          </Text>
        </PressableScale>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingLeft: spacing.lg,
    paddingRight: spacing.sm,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    borderWidth: borderWidth.hairline,
    alignSelf: 'stretch',
  },
  message: {
    flex: 1,
  },
  action: {
    // Not a `Button`: every button variant paints its own label colour, and
    // none of them is legible on a dark toast. Overriding one here would give
    // "ghost" a second meaning that only this component knows about.
    paddingHorizontal: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
