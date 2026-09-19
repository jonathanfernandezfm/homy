import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  avatarInkFor,
  borderWidth,
  colors,
  memberAvatarColorFor,
  radius,
} from '../../design/tokens';
import { fontFamilies } from '../../design/typography';
import { Text } from './text';

export type AvatarSize = 'sm' | 'md' | 'lg';

export interface AvatarProps {
  readonly name: string;
  /**
   * The fill; derived from `seed` when not given. Whatever it is, the initials
   * pick the legible one of ink and paper for it.
   */
  readonly color?: string;
  /** Membership id, so the same person keeps a colour across screens. */
  readonly seed?: string;
  readonly size?: AvatarSize;
  /** Drawn as a ring, for "this is you" or "their turn". */
  readonly highlighted?: boolean;
  readonly testID?: string;
}

const SIZES: Readonly<Record<AvatarSize, { box: number; font: number }>> = {
  sm: { box: 28, font: 12 },
  md: { box: 40, font: 16 },
  lg: { box: 64, font: 24 },
};

/**
 * Initials on a member colour. No photographs in the MVP: a household is three
 * or four people, initials tell them apart, and nobody has to upload anything.
 *
 * At most two letters, taken from the first and last word — "Ana Ruiz" is AR,
 * "ana" is A. The whole name is what a screen reader hears.
 */
export function initialsOf(name: string): string {
  const words = name
    .trim()
    .split(/\s+/)
    .filter((word) => word.length > 0);
  const first = words[0];
  if (first === undefined) return '?';
  const last = words.length > 1 ? words[words.length - 1] : undefined;
  const head = [...first][0] ?? '';
  const tail = last === undefined ? '' : ([...last][0] ?? '');
  return (head + tail).toLocaleUpperCase();
}

export function Avatar({
  name,
  color,
  seed,
  size = 'md',
  highlighted = false,
  testID,
}: AvatarProps): ReactElement {
  const metrics = SIZES[size];
  const background = color ?? memberAvatarColorFor(seed ?? name);
  const initialsColor = avatarInkFor(background);

  return (
    <View
      testID={testID}
      accessible
      accessibilityRole="image"
      accessibilityLabel={name}
      style={[
        styles.base,
        {
          width: metrics.box,
          height: metrics.box,
          backgroundColor: background,
          borderColor: highlighted ? colors.ink : colors.paperRaised,
          borderWidth: highlighted ? borderWidth.thick : borderWidth.hairline,
        },
      ]}
    >
      <Text
        // Paper on the deep member hues, ink on the two light ones — computed,
        // because `color` can also arrive from a chart legend or a test.
        style={[
          styles.initials,
          { color: initialsColor, fontSize: metrics.font, lineHeight: metrics.font * 1.2 },
        ]}
        accessibilityElementsHidden
        importantForAccessibility="no"
      >
        {initialsOf(name)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initials: {
    fontFamily: fontFamilies.displaySemiBold,
  },
});
