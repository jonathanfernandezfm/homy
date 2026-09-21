import type { ReactElement } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import {
  borderWidth,
  colors,
  isDarkTile,
  radius,
  shadows,
  spacing,
  type TileSize,
  type TileTint,
  tileSize,
  tileTintAt,
} from '../../design/tokens';
import { type ChoreIcon, iconFor } from '../icons/registry';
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

/** A line glyph, which is mostly whitespace, so it stays modest. */
const VECTOR_RATIO = 0.46;

/**
 * Painted art, which is a filled subject edge to edge in its own file, so it
 * takes more of the square. Any less and a gouache pot reads as a stamp on a
 * coloured card rather than as the tile's subject.
 */
const PAINTED_RATIO = 0.62;

/**
 * The squircle a chore lives in — the single most repeated shape in Hofy
 * (spec §6). Tints alternate across a grid so a wall of them reads as a painted
 * set; the darkest tint flips its icon to paper so contrast holds.
 *
 * Two kinds of icon go inside it (`ui/icons/registry.ts`), and they are drawn
 * differently on purpose:
 *
 * - A **vector** glyph is tinted duotone in the tile's foreground colour, which
 *   is what flips to paper on the dark tint.
 * - **Painted** art carries its own colours, so nothing about it can be tinted.
 *   It gets the larger share of the square, and on the one dark tint it is set
 *   on a small paper plate: full-colour gouache directly on saturated `sage700`
 *   loses its own greens to the background and muddies its shadows, and dimming
 *   or recolouring the art is not available. The tint still rings the plate, so
 *   the grid keeps its rhythm.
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
  const icon = iconFor(iconKey);
  const side = tileSize[size];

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
      <Art icon={icon} side={side} dark={dark} />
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

interface ArtProps {
  readonly icon: ChoreIcon;
  /** The tile's side; the art is a fraction of it, never a fixed size. */
  readonly side: number;
  readonly dark: boolean;
}

/** Whichever of the two the key resolved to, drawn to fit the same square. */
function Art({ icon, side, dark }: ArtProps): ReactElement {
  if (icon.kind === 'vector') {
    const foreground = dark ? colors.onDark : colors.forest;
    return (
      <icon.Glyph
        size={Math.round(side * VECTOR_RATIO)}
        weight="duotone"
        color={foreground}
        duotoneColor={foreground}
        duotoneOpacity={dark ? 0.35 : 0.28}
      />
    );
  }

  const box = Math.round(side * PAINTED_RATIO);
  const art = (
    <Image
      source={icon.source}
      style={{ width: box, height: box }}
      resizeMode="contain"
      // The tile above already names the chore; inverting the colours of a
      // painting would only make it unreadable.
      accessibilityIgnoresInvertColors
    />
  );

  if (!dark) return art;
  return <View style={styles.plate}>{art}</View>;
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
  plate: {
    // The squircle again, at the scale the art sits on: `radius.md` on a plate
    // of roughly 53–65 px keeps the same corner-to-side proportion the tile has.
    borderRadius: radius.md,
    backgroundColor: colors.paperRaised,
    padding: spacing.xs,
  },
});
