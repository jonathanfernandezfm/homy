import { type ReactElement, type ReactNode, useEffect } from 'react';
import { type LayoutChangeEvent, Modal, Pressable, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, {
  interpolate,
  runOnJS,
  SlideInDown,
  SlideOutDown,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { durations, sheetSpring, useMotion } from '../../design/motion';
import { borderWidth, colors, radius, shadows, spacing } from '../../design/tokens';
import { Text } from '../atoms/text';

export interface SheetProps {
  readonly visible: boolean;
  readonly onClose: () => void;
  readonly children: ReactNode;
  readonly title?: string;
  /** The italic gloss under the title, as in `SectionHeader`. */
  readonly caption?: string;
  /** What tapping the scrim is called, for a screen reader. */
  readonly dismissLabel: string;
  readonly testID?: string;
}

/**
 * The bottom sheet every modal moment in Homy uses: the success sheet after a
 * log, the sticker preview, the chore editor's pickers.
 *
 * It is the *base* — it owns the scrim, the rounded top, the grab handle, the
 * safe-area inset and the enter/exit animation, and nothing else. What goes
 * inside is the caller's business; a sheet that knew about points would not be
 * reusable for a printer dialog.
 *
 * Built on `Modal`, which gets the platform's own focus trapping and
 * back-button handling for free. The grab handle and title are a drag area:
 * pulled far or fast enough the sheet leaves, otherwise it springs back. Only
 * that area drags, so a sheet whose body scrolls never fights its own list.
 */
export function Sheet({
  visible,
  onClose,
  children,
  title,
  caption,
  dismissLabel,
  testID,
}: SheetProps): ReactElement {
  const motion = useMotion();
  const insets = useSafeAreaInsets();
  const dragY = useSharedValue(0);
  const sheetHeight = useSharedValue(0);

  // The sheet stays mounted inside the `Modal`, so a sheet dragged away must
  // be back in place the next time it opens.
  useEffect(() => {
    if (visible) dragY.value = 0;
  }, [visible, dragY]);

  const handleLayout = (event: LayoutChangeEvent) => {
    sheetHeight.value = event.nativeEvent.layout.height;
  };

  const drag = Gesture.Pan()
    .enabled(!motion.reduced)
    .activeOffsetY([-8, 8])
    .onUpdate((event) => {
      // Downward follows the finger; upward resists, as paper pinned at the
      // bottom would.
      dragY.value = event.translationY > 0 ? event.translationY : event.translationY / 6;
    })
    .onEnd((event) => {
      const height = sheetHeight.value;
      const pulledFar = dragY.value > height * DISMISS_DISTANCE;
      const flicked = event.velocityY > DISMISS_VELOCITY;
      if (height > 0 && (pulledFar || flicked)) {
        dragY.value = withTiming(height, { duration: durations.fade }, (finished) => {
          if (finished) runOnJS(onClose)();
        });
      } else {
        dragY.value = withSpring(0, { ...sheetSpring, velocity: event.velocityY });
      }
    });

  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: dragY.value }],
  }));

  // The scrim thins out as the sheet is pulled away, so the page underneath
  // is already coming back before the finger lets go.
  const scrimStyle = useAnimatedStyle(() => ({
    opacity:
      sheetHeight.value > 0 ? interpolate(dragY.value, [0, sheetHeight.value], [1, 0], 'clamp') : 1,
  }));

  return (
    <Modal
      visible={visible}
      transparent
      animationType={motion.reduced ? 'none' : 'fade'}
      onRequestClose={onClose}
      statusBarTranslucent
    >
      {/* A `Modal` renders outside the app's root view on Android, so gestures
          inside it need a root of their own. */}
      <GestureHandlerRootView style={styles.root} testID={testID}>
        <Animated.View style={[styles.scrim, scrimStyle]}>
          <Pressable
            style={styles.fill}
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel={dismissLabel}
          />
        </Animated.View>
        {/* Two layers on purpose: the outer one owns the enter/exit animation,
            the inner one the drag, so neither overwrites the other's transform. */}
        <Animated.View
          entering={motion.reduced ? undefined : SlideInDown.springify().damping(22).mass(1.1)}
          exiting={motion.reduced ? undefined : SlideOutDown.duration(180)}
        >
          <Animated.View
            onLayout={handleLayout}
            style={[
              styles.sheet,
              shadows.floating,
              { paddingBottom: insets.bottom + spacing.xl },
              sheetStyle,
            ]}
          >
            <GestureDetector gesture={drag}>
              <View style={styles.grabArea}>
                <View
                  style={styles.handle}
                  accessibilityElementsHidden
                  importantForAccessibility="no-hide-descendants"
                />
                {title === undefined ? null : (
                  <View
                    style={styles.header}
                    accessible
                    accessibilityRole="header"
                    accessibilityLabel={caption === undefined ? title : `${title}. ${caption}`}
                  >
                    <Text variant="heading" align="center" importantForAccessibility="no">
                      {title}
                    </Text>
                    {caption === undefined ? null : (
                      <Text variant="sectionCaption" align="center" importantForAccessibility="no">
                        {caption}
                      </Text>
                    )}
                  </View>
                )}
              </View>
            </GestureDetector>
            <View style={styles.body}>{children}</View>
          </Animated.View>
        </Animated.View>
      </GestureHandlerRootView>
    </Modal>
  );
}

/** Past this fraction of its own height, a released sheet leaves. */
const DISMISS_DISTANCE = 0.3;
/** A downward flick faster than this (px/s) leaves however short it was. */
const DISMISS_VELOCITY = 900;

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  scrim: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.scrim,
  },
  fill: {
    flex: 1,
  },
  sheet: {
    backgroundColor: colors.paperRaised,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    borderWidth: borderWidth.hairline,
    borderColor: colors.border,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    gap: spacing.lg,
  },
  grabArea: {
    // Pulls the drag area up to the sheet's top edge, so the whole strip above
    // the title can be grabbed, not just the thin handle.
    marginTop: -spacing.sm,
    paddingTop: spacing.sm,
    gap: spacing.lg,
  },
  handle: {
    alignSelf: 'center',
    width: 44,
    height: 5,
    borderRadius: radius.full,
    backgroundColor: colors.borderStrong,
    marginBottom: spacing.sm,
  },
  header: {
    gap: 2,
  },
  body: {
    gap: spacing.lg,
  },
});
