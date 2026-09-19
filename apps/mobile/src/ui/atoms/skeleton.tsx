import { type ReactElement, useEffect } from 'react';
import { type DimensionValue, StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { useMotion } from '../../design/motion';
import { colors, radius } from '../../design/tokens';

export interface SkeletonProps {
  readonly width?: DimensionValue;
  readonly height?: number;
  readonly radiusToken?: keyof typeof radius;
  readonly testID?: string;
}

const CYCLE_MS = 1400;

/**
 * A placeholder block that breathes. The pulse is a *decorative* loop, so
 * reduce-motion stops it entirely rather than shortening it — the block still
 * shows, it simply sits still (`useMotion().allowsDecorativeMotion`).
 *
 * Skeletons are announced as "busy" so a screen reader says something is
 * loading instead of reading a row of empty views.
 */
export function Skeleton({
  width = '100%',
  height = 16,
  radiusToken = 'sm',
  testID,
}: SkeletonProps): ReactElement {
  const motion = useMotion();
  const pulse = useSharedValue(0.55);

  useEffect(() => {
    if (!motion.allowsDecorativeMotion) {
      pulse.value = 0.55;
      return;
    }
    pulse.value = withRepeat(
      withTiming(1, { duration: CYCLE_MS / 2, easing: Easing.inOut(Easing.quad) }),
      -1,
      true,
    );
    return () => {
      cancelAnimation(pulse);
    };
  }, [motion.allowsDecorativeMotion, pulse]);

  const animatedStyle = useAnimatedStyle(() => ({ opacity: pulse.value }));

  return (
    <Animated.View
      testID={testID}
      accessible
      accessibilityRole="progressbar"
      accessibilityState={{ busy: true }}
      style={[styles.block, { width, height, borderRadius: radius[radiusToken] }, animatedStyle]}
    />
  );
}

/**
 * A paragraph that is still loading: three lines of decreasing width, which is
 * what ragged prose looks like from a distance. Fixed rather than configurable
 * — a "how many lines" prop invites callers to guess at the shape of content
 * they have not fetched yet.
 */
const PARAGRAPH_WIDTHS: readonly DimensionValue[] = ['100%', '86%', '62%'];

export function SkeletonLines(): ReactElement {
  return (
    <View style={styles.lines}>
      {PARAGRAPH_WIDTHS.map((width) => (
        <Skeleton key={String(width)} width={width} height={14} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  block: {
    backgroundColor: colors.sage100,
  },
  lines: {
    gap: 8,
    alignSelf: 'stretch',
  },
});
