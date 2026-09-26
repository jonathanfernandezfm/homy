import type { ReactElement } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { colors, radius, spacing, type TileSize, tileSize } from '../../design/tokens';
import { IconTile } from '../atoms/icon-tile';
import { PointsBadge } from '../atoms/points-badge';
import { Text } from '../atoms/text';

export interface QuickLogTileProps {
  /** A domain `iconKey`. */
  readonly iconKey: string;
  /** The chore's name, already translated. */
  readonly label: string;
  readonly points: number;
  /** "12 points", spelled out for a screen reader. */
  readonly pointsLabel: string;
  readonly onPress: () => void;
  /** Long press opens the chore (spec §6). */
  readonly onLongPress?: () => void;
  /** True while this tile's log is in flight. */
  readonly busy?: boolean;
  /** What the tap does, for a screen reader. */
  readonly hint?: string;
  /** Position in the grid, which decides the tile tint. */
  readonly index?: number;
  readonly size?: TileSize;
  readonly testID?: string;
}

/**
 * The tile the whole product is built around: tap it and the chore is logged
 * (spec §6, "Quick log").
 *
 * Its sibling `SelectableTile` looks almost the same and means something
 * completely different — one records that a chore was *done*, the other that it
 * was *chosen* during onboarding. Keeping them apart is deliberate: the day the
 * quick-log tile needs a "logging…" state or a points badge, a shared component
 * would have grown a `mode` prop and both screens would own half of it.
 *
 * The points sit right under the name because effort is the thing people
 * compare, and a number that belongs to its name reads faster than one parked a
 * blank line away. Reserving the name's second line kept every number in a row
 * on one baseline, but a one-line name then floated far above its own points —
 * the tighter pairing is the better trade in a grid read tile by tile.
 *
 * It takes no width of its own: `TileGrid` owns the tracks, and a tile that
 * measured itself would be the fixed-width tile this grid was fixed to stop
 * being.
 */

/** A longer name is cut here rather than pushing its points down the row. */
const CAPTION_LINES = 2;

export function QuickLogTile({
  iconKey,
  label,
  points,
  pointsLabel,
  onPress,
  onLongPress,
  busy = false,
  hint,
  index = 0,
  size = 'md',
  testID,
}: QuickLogTileProps): ReactElement {
  return (
    <View style={styles.wrapper}>
      <View>
        <IconTile
          iconKey={iconKey}
          index={index}
          size={size}
          disabled={busy}
          busy={busy}
          onPress={onPress}
          onLongPress={onLongPress}
          accessibilityLabel={`${label}. ${pointsLabel}`}
          accessibilityHint={hint}
          testID={testID}
        />
        {busy ? (
          // Over the tile rather than instead of it: the tile is what was
          // tapped, and replacing it with a spinner makes the grid jump.
          <View
            style={[styles.busy, { width: tileSize[size], height: tileSize[size] }]}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          >
            <ActivityIndicator size="small" color={colors.forest} />
          </View>
        ) : null}
      </View>
      {/*
       * Hidden from the reader: the tile already announces the name and the
       * points, and a grid of twenty chores read twice each is unusable.
       */}
      <View
        style={styles.caption}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        {/*
         * The name hangs from the icon — always the same gap below the squircle,
         * whether it takes one line or two — and the points follow it directly.
         */}
        <Text variant="caption" align="center" numberOfLines={CAPTION_LINES}>
          {label}
        </Text>
        {/*
         * A row rather than a column: `PointsBadge` pins itself to the start of
         * its cross axis, which a column's `alignItems` cannot override — so the
         * axis is turned instead and `justifyContent` does the centring.
         */}
        <View style={styles.points}>
          <PointsBadge points={points} size="sm" tone="quiet" accessibilityLabel={pointsLabel} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    alignItems: 'center',
    gap: spacing.xs,
  },
  busy: {
    position: 'absolute',
    top: 0,
    left: 0,
    borderRadius: radius.lg,
    backgroundColor: colors.paperVeil,
    alignItems: 'center',
    justifyContent: 'center',
    pointerEvents: 'none',
  },
  caption: {
    alignSelf: 'stretch',
  },
  points: {
    flexDirection: 'row',
    justifyContent: 'center',
  },
});
