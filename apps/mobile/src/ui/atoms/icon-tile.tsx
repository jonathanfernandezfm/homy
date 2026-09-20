import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  borderWidth,
  colors,
  isDarkTile,
  radius,
  shadows,
  type TileSize,
  type TileTint,
  tileSize,
  tileTintAt,
} from '../../design/tokens';
import { iconFor } from '../icons/registry';
import { PressableScale } from './pressable-scale';

export interface IconTileProps {
  /** A domain `iconKey`; unknown keys fall back rather than throw. */
  readonly iconKey: string;
  /** Position in the grid, which decides the tint. Ignored when `tint` is set. */
  readonly index?: number;
  readonly tint?: TileTint;
  readonly size?: TileSize;
  readonly onPress?: () => void;
  readonly onLongPress?: () => void;
  readonly disabled?: boolean;
  /** The chore's name, translated. Required either way — a tile always names
   * something, whether it is announced as a button or as an image. */
  readonly accessibilityLabel: string;
  readonly accessibilityHint?: string;
  readonly selected?: boolean;
  /** Announced as "busy" rather than merely dimmed (`disabled`). */
  readonly busy?: boolean;
  readonly testID?: string;
}

const ICON_RATIO = 0.46;

/**
 * The squircle a chore lives in — the single most repeated shape in Homy
 * (spec §6). Tints alternate across a grid so a wall of them reads as a painted
 * set; the darkest tint flips its icon to paper so contrast holds.
 *
 * The press is springy (`.96`) and haptic, because tapping one of these *is*
 * the product: "anything slower than open → tap tile is a bug" (spec §1).
 */
export function IconTile({
  iconKey,
  index = 0,
  tint,
  size = 'md',
  onPress,
  onLongPress,
  disabled = false,
  accessibilityLabel,
  accessibilityHint,
  selected = false,
  busy = false,
  testID,
}: IconTileProps): ReactElement {
  const resolvedTint = tint ?? tileTintAt(index);
  const dark = isDarkTile(resolvedTint);
  const IconComponent = iconFor(iconKey);
  const side = tileSize[size];
  const iconSize = Math.round(side * ICON_RATIO);
  const foreground = dark ? colors.onDark : colors.forest;

  const shape = [
    styles.tile,
    shadows.raised,
    {
      width: side,
      height: side,
      backgroundColor: colors[resolvedTint],
      borderColor: selected ? colors.forest : colors.border,
      borderWidth: selected ? borderWidth.thick : borderWidth.hairline,
    },
  ];

  const glyph = (
    <View style={styles.center} accessibilityElementsHidden importantForAccessibility="no">
      <IconComponent
        size={iconSize}
        weight="duotone"
        color={foreground}
        duotoneColor={foreground}
        duotoneOpacity={dark ? 0.35 : 0.28}
      />
    </View>
  );

  /**
   * A tile with nothing to do is a picture, not a button. It matters: the most
   * common place a tile appears is the leading slot of a `ListRow`, which is
   * itself pressable — and a button inside a button is invalid on web and an
   * extra, useless focus stop everywhere else.
   */
  if (onPress === undefined && onLongPress === undefined) {
    return (
      <View
        testID={testID}
        accessible
        accessibilityRole="image"
        accessibilityLabel={accessibilityLabel}
        style={shape}
      >
        {glyph}
      </View>
    );
  }

  return (
    <PressableScale
      testID={testID}
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      accessibilityRole="button"
      accessibilityState={{ selected, busy }}
      disabled={disabled}
      onPress={onPress}
      onLongPress={onLongPress}
      haptic="medium"
      unconstrained
      style={shape}
    >
      {glyph}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  tile: {
    // 28 on a 72–88 px square is the squircle the design asks for.
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
