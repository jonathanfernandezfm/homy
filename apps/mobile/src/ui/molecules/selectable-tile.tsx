import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import type { TileSize } from '../../design/tokens';
import { borderWidth, colors, lineHeight, radius, spacing } from '../../design/tokens';
import { IconTile } from '../atoms/icon-tile';
import { Text } from '../atoms/text';
import { uiIcons } from '../icons/registry';

export interface SelectableTileProps {
  /** A domain `iconKey`. */
  readonly iconKey: string;
  /** The translated chore name, shown under the tile. */
  readonly label: string;
  readonly selected: boolean;
  readonly onToggle: () => void;
  /** Position in the grid, which decides the tile tint. */
  readonly index?: number;
  readonly size?: TileSize;
  readonly disabled?: boolean;
  /**
   * A word pinned to the tile's top-left corner, opposite the check: "Today"
   * on a chore that is already in Today. Read out after the name, so the tag
   * is never the only way to learn it.
   */
  readonly note?: string;
  /** What a screen reader hears for the note, when the tag alone is too terse. */
  readonly noteAccessibilityLabel?: string;
  readonly testID?: string;
}

const CHECK_SIZE = 24;

/** As on the quick-log tile: both lines are reserved so a row is one height. */
const CAPTION_LINES = 2;

/**
 * A chore tile that can be ticked: the squircle from the quick-log grid, a name
 * under it, and a small forest check in the corner when it is chosen.
 *
 * It exists because "pick your chores" is a *grid of choices*, not a list of
 * switches — a person should be able to see twenty chores at once and tap the
 * five that are theirs. The check badge carries the state visually; the
 * accessibility state carries it for a screen reader, so the tick is never the
 * only signal.
 *
 * Like its quick-log sibling it takes no width of its own — `TileGrid` owns the
 * tracks — and reserves both caption lines, so a row of five tiles is one row
 * rather than five differently tall ones.
 */
export function SelectableTile({
  iconKey,
  label,
  selected,
  onToggle,
  index = 0,
  size = 'md',
  disabled = false,
  note,
  noteAccessibilityLabel,
  testID,
}: SelectableTileProps): ReactElement {
  const Check = uiIcons.check;

  return (
    <View style={styles.wrapper}>
      <View>
        <IconTile
          iconKey={iconKey}
          index={index}
          size={size}
          selected={selected}
          disabled={disabled}
          onPress={onToggle}
          accessibilityLabel={
            note === undefined ? label : `${label}. ${noteAccessibilityLabel ?? note}`
          }
          testID={testID}
        />
        {note === undefined ? null : (
          <View
            style={styles.note}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          >
            <Text variant="overline" tone="forest" style={styles.noteText} numberOfLines={1}>
              {note}
            </Text>
          </View>
        )}
        {selected ? (
          <View
            style={styles.badge}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          >
            <Check size={14} weight="bold" color={colors.onDark} />
          </View>
        ) : null}
      </View>
      {/*
       * Hidden from the reader: the tile above already announces the same name
       * as its label, and a chore read twice per tile makes a grid of twenty
       * unbearable to listen to.
       */}
      <View style={styles.label}>
        <Text
          variant="caption"
          align="center"
          tone={selected ? 'forest' : 'inkSoft'}
          numberOfLines={CAPTION_LINES}
          accessibilityElementsHidden
          importantForAccessibility="no"
        >
          {label}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    alignItems: 'center',
    gap: spacing.xs,
  },
  label: {
    alignSelf: 'stretch',
    // Hung from the tile, as on the quick-log grid: the gap under a squircle is
    // the same on every tile, and only the unused second line varies. Reserved
    // with `minHeight` so a larger OS type scale lengthens the box instead of
    // cutting the name in half.
    justifyContent: 'flex-start',
    minHeight: lineHeight.xs * CAPTION_LINES,
  },
  note: {
    position: 'absolute',
    top: -6,
    left: -6,
    // Never wider than the tile it hangs from, however long the word is in
    // the reader's language: it truncates instead of covering its neighbour.
    maxWidth: '100%',
    paddingHorizontal: spacing.sm,
    paddingVertical: 1,
    borderRadius: radius.full,
    backgroundColor: colors.sage100,
    borderWidth: borderWidth.thick,
    borderColor: colors.paper,
    // A tag, not a target: a tap on it still ticks the tile underneath.
    pointerEvents: 'none',
  },
  noteText: {
    // The overline's tracking is for a heading; on a tag this small it only
    // pushes the word into the ellipsis.
    letterSpacing: 0.4,
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -4,
    width: CHECK_SIZE,
    height: CHECK_SIZE,
    borderRadius: radius.full,
    backgroundColor: colors.forest,
    borderWidth: borderWidth.thick,
    borderColor: colors.paper,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
