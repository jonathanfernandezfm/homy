import * as Haptics from 'expo-haptics';
import type { ReactElement, ReactNode } from 'react';
import { useCallback } from 'react';
import {
  type AccessibilityRole,
  Platform,
  Pressable,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { pressSpring, useMotion } from '../../design/motion';
import { DISABLED_OPACITY, MIN_TOUCH_TARGET } from '../../design/tokens';
import { a11yStateProps, type ToggleState } from '../a11y-state';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export type HapticStrength = 'none' | 'light' | 'medium' | 'success';

export interface PressableScaleProps {
  readonly children: ReactNode;
  readonly onPress?: () => void;
  readonly onLongPress?: () => void;
  readonly disabled?: boolean;
  /** Required: nothing pressable in Hofy is unnamed (spec §6). */
  readonly accessibilityLabel: string;
  readonly accessibilityHint?: string;
  readonly accessibilityRole?: AccessibilityRole;
  /**
   * What the control's state is. It reaches a device as `accessibilityState`
   * and the DOM as the `aria-*` attribute its role calls for — see
   * `ui/a11y-state.ts`, which owns that mapping.
   */
  readonly accessibilityState?: ToggleState;
  readonly style?: StyleProp<ViewStyle>;
  readonly haptic?: HapticStrength;
  /** Skips the minimum-height floor for things laid out on a fixed grid. */
  readonly unconstrained?: boolean;
  readonly testID?: string;
}

/** Haptics are a native-only module; on web the call is simply not made. */
async function fireHaptic(strength: HapticStrength): Promise<void> {
  if (strength === 'none' || Platform.OS === 'web') return;
  try {
    if (strength === 'success') {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      return;
    }
    await Haptics.impactAsync(
      strength === 'light' ? Haptics.ImpactFeedbackStyle.Light : Haptics.ImpactFeedbackStyle.Medium,
    );
  } catch {
    // A device with no haptic engine is not a reason to drop the press.
  }
}

/**
 * The press behaviour every tappable thing in Hofy shares: a spring down to
 * `PRESS_SCALE`, a spring back, and one haptic tick (spec §6).
 *
 * Reduce-motion turns the scale off entirely rather than shortening it — a
 * 40 ms squash is worse than none — while the haptic stays, because it is
 * feedback, not decoration.
 */
export function PressableScale({
  children,
  onPress,
  onLongPress,
  disabled = false,
  accessibilityLabel,
  accessibilityHint,
  accessibilityRole = 'button',
  accessibilityState,
  style,
  haptic = 'light',
  unconstrained = false,
  testID,
}: PressableScaleProps): ReactElement {
  const motion = useMotion();
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handlePressIn = useCallback(() => {
    scale.value = withSpring(motion.pressScale, pressSpring);
  }, [motion.pressScale, scale]);

  const handlePressOut = useCallback(() => {
    scale.value = withSpring(1, pressSpring);
  }, [scale]);

  const handlePress = useCallback(() => {
    void fireHaptic(haptic);
    onPress?.();
  }, [haptic, onPress]);

  return (
    <AnimatedPressable
      testID={testID}
      accessible
      accessibilityRole={accessibilityRole}
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      {...a11yStateProps(accessibilityRole, { disabled, ...accessibilityState })}
      disabled={disabled}
      onPress={handlePress}
      onLongPress={onLongPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      style={[
        unconstrained ? null : { minHeight: MIN_TOUCH_TARGET, minWidth: MIN_TOUCH_TARGET },
        disabled ? { opacity: DISABLED_OPACITY } : null,
        animatedStyle,
        style,
      ]}
    >
      {children}
    </AnimatedPressable>
  );
}
