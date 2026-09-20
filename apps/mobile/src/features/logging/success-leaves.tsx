import { type ReactElement, useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { durations, useMotion } from '../../design/motion';
import { colors } from '../../design/tokens';
import { uiIcons } from '../../ui/icons/registry';

/**
 * Three leaves that drift up behind the mascot when a chore is logged (spec §6,
 * "success sheet with floating leaves").
 *
 * Decoration, and treated as such: it runs once, it is hidden from screen
 * readers, it cannot be tapped, and reduce-motion does not shorten it but stops
 * it from starting — a 40 ms flick of three leaves is worse than none at all
 * (`useMotion().allowsDecorativeMotion`).
 */

interface LeafSpec {
  readonly left: number;
  readonly delay: number;
  readonly rise: number;
  readonly size: number;
  readonly drift: number;
}

const LEAF_FIELD_WIDTH = 200;

const LEAVES: readonly LeafSpec[] = [
  { left: 10, delay: 0, rise: 78, size: 20, drift: -10 },
  { left: 92, delay: 140, rise: 104, size: 26, drift: 8 },
  { left: 166, delay: 280, rise: 70, size: 16, drift: 14 },
];

function Leaf({ spec }: { spec: LeafSpec }): ReactElement {
  const progress = useSharedValue(0);
  const Glyph = uiIcons.sprig;

  useEffect(() => {
    progress.value = withDelay(
      spec.delay,
      withTiming(1, { duration: durations.celebrate, easing: Easing.out(Easing.cubic) }),
    );
  }, [progress, spec.delay]);

  const style = useAnimatedStyle(() => ({
    opacity: progress.value < 0.5 ? progress.value * 2 : (1 - progress.value) * 2,
    transform: [
      { translateY: -spec.rise * progress.value },
      { translateX: spec.drift * progress.value },
      { rotate: `${progress.value * 40 - 20}deg` },
    ],
  }));

  return (
    <Animated.View style={[styles.leaf, { left: spec.left }, style]}>
      <Glyph
        size={spec.size}
        weight="duotone"
        color={colors.sage500}
        duotoneColor={colors.sage300}
      />
    </Animated.View>
  );
}

export function SuccessLeaves(): ReactElement | null {
  const motion = useMotion();
  if (!motion.allowsDecorativeMotion) return null;

  return (
    <View
      style={styles.field}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {LEAVES.map((spec) => (
        <Leaf key={spec.left} spec={spec} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    position: 'absolute',
    bottom: 0,
    // A fixed width centred on the mascot rather than the full sheet: the leaves
    // belong to the cat, and spread across the whole width they read as debris.
    alignSelf: 'center',
    width: LEAF_FIELD_WIDTH,
    height: 140,
    pointerEvents: 'none',
  },
  leaf: {
    position: 'absolute',
    bottom: 0,
  },
});
