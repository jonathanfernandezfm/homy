import type { ReactElement, ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { borderWidth, colors, radius, spacing } from '../../design/tokens';
import { Text } from '../../ui/atoms/text';

export interface ScanFrameProps {
  /** The camera. Drawn behind the frame and clipped by it. */
  readonly children: ReactNode;
  readonly hint: string;
}

/**
 * The cozy window the camera looks through (spec §6, "full-screen camera with a
 * cozy frame").
 *
 * Presentational, and pointedly not full-screen: a viewfinder the size of a
 * postcard, with paper around it and four sage corner marks, sits better in this
 * product than a black rectangle — and it leaves room underneath for the typed
 * code, which is the same screen's other half.
 */
export function ScanFrame({ children, hint }: ScanFrameProps): ReactElement {
  return (
    <View style={styles.wrapper}>
      <View style={styles.window}>
        {children}
        <View
          style={styles.marks}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          <View style={[styles.mark, styles.topLeft]} />
          <View style={[styles.mark, styles.topRight]} />
          <View style={[styles.mark, styles.bottomLeft]} />
          <View style={[styles.mark, styles.bottomRight]} />
        </View>
      </View>
      <Text variant="caption" align="center">
        {hint}
      </Text>
    </View>
  );
}

const MARK = 34;

const styles = StyleSheet.create({
  wrapper: {
    gap: spacing.sm,
    alignSelf: 'stretch',
  },
  window: {
    // A square, which is the shape of the thing being looked at.
    aspectRatio: 1,
    alignSelf: 'center',
    width: '86%',
    borderRadius: radius.lg,
    borderWidth: borderWidth.thick,
    borderColor: colors.borderStrong,
    backgroundColor: colors.cat,
    overflow: 'hidden',
  },
  marks: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    pointerEvents: 'none',
  },
  mark: {
    position: 'absolute',
    width: MARK,
    height: MARK,
    borderColor: colors.sage300,
  },
  topLeft: {
    top: spacing.md,
    left: spacing.md,
    borderTopWidth: borderWidth.thick,
    borderLeftWidth: borderWidth.thick,
    borderTopLeftRadius: radius.sm,
  },
  topRight: {
    top: spacing.md,
    right: spacing.md,
    borderTopWidth: borderWidth.thick,
    borderRightWidth: borderWidth.thick,
    borderTopRightRadius: radius.sm,
  },
  bottomLeft: {
    bottom: spacing.md,
    left: spacing.md,
    borderBottomWidth: borderWidth.thick,
    borderLeftWidth: borderWidth.thick,
    borderBottomLeftRadius: radius.sm,
  },
  bottomRight: {
    bottom: spacing.md,
    right: spacing.md,
    borderBottomWidth: borderWidth.thick,
    borderRightWidth: borderWidth.thick,
    borderBottomRightRadius: radius.sm,
  },
});
