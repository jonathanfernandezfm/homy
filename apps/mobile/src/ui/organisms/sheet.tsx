import type { ReactElement, ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import Animated, { SlideInDown, SlideOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMotion } from '../../design/motion';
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
 * The bottom sheet every modal moment in Hofy uses: the success sheet after a
 * log, the sticker preview, the chore editor's pickers.
 *
 * It is the *base* — it owns the scrim, the rounded top, the grab handle, the
 * safe-area inset and the enter/exit animation, and nothing else. What goes
 * inside is the caller's business; a sheet that knew about points would not be
 * reusable for a printer dialog.
 *
 * Built on `Modal` rather than a gesture library: the MVP needs a sheet that
 * appears and dismisses, not one that can be dragged to a detent, and `Modal`
 * gets the platform's own focus trapping and back-button handling for free.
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

  return (
    <Modal
      visible={visible}
      transparent
      animationType={motion.reduced ? 'none' : 'fade'}
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={styles.root} testID={testID}>
        <Pressable
          style={styles.scrim}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={dismissLabel}
        />
        <Animated.View
          entering={motion.reduced ? undefined : SlideInDown.springify().damping(22).mass(1.1)}
          exiting={motion.reduced ? undefined : SlideOutDown.duration(180)}
          style={[styles.sheet, shadows.floating, { paddingBottom: insets.bottom + spacing.xl }]}
        >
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
          <View style={styles.body}>{children}</View>
        </Animated.View>
      </View>
    </Modal>
  );
}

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
