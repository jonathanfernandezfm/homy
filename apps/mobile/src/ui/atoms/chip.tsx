import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { borderWidth, colors, radius, spacing } from '../../design/tokens';
import type { Icon } from '../icons/registry';
import { PressableScale } from './pressable-scale';
import { Text } from './text';

export type ChipTone = 'neutral' | 'sage' | 'teal' | 'marigold' | 'terracotta';

export interface ChipProps {
  readonly label: string;
  readonly onPress?: () => void;
  readonly selected?: boolean;
  readonly tone?: ChipTone;
  readonly icon?: Icon;
  readonly disabled?: boolean;
  /**
   * Fills the column it is given instead of hugging its label — what a chip
   * does inside a segmented row (`OptionChips`, `layout="segmented"`). The
   * padding shrinks to match: in a segmented control the fill *is* the column,
   * so the padding buys nothing and the label needs every pixel of it.
   */
  readonly fullWidth?: boolean;
  readonly accessibilityLabel?: string;
  readonly testID?: string;
}

interface ChipPalette {
  readonly idle: string;
  readonly active: string;
  readonly idleContent: string;
  readonly activeContent: string;
}

/**
 * A selected chip is a filled label, so every `active` below is the deep
 * sibling of its tone rather than the painted hue: `sage700`, `teal600` and
 * `terracotta` are all mid-tones that leave their label under 4.5:1.
 * `marigold` is the exception — it is light enough to carry `ink` — and it
 * keeps its exact value.
 */
const TONES: Readonly<Record<ChipTone, ChipPalette>> = {
  neutral: {
    idle: colors.paperRaised,
    active: colors.forest,
    idleContent: colors.ink,
    activeContent: colors.onDark,
  },
  sage: {
    idle: colors.sage100,
    active: colors.sage800,
    idleContent: colors.forest,
    activeContent: colors.onDark,
  },
  teal: {
    idle: colors.teal100,
    active: colors.teal700,
    idleContent: colors.ink,
    activeContent: colors.onDark,
  },
  marigold: {
    idle: '#F6E3C4',
    active: colors.marigold,
    idleContent: '#7A4F12',
    activeContent: colors.ink,
  },
  terracotta: {
    idle: '#F4D9D1',
    active: colors.terracottaDeep,
    idleContent: '#8A2F1B',
    activeContent: colors.onDark,
  },
};

/**
 * A period selector, an area filter, a status pill. Selectable chips report
 * `selected` to the accessibility layer, so a screen reader announces the
 * chosen period rather than reading four identical buttons.
 *
 * A chip that is not pressable renders as a plain view with `role="text"`,
 * because a focus stop that does nothing is noise.
 */
export function Chip({
  label,
  onPress,
  selected = false,
  tone = 'neutral',
  icon: IconComponent,
  disabled = false,
  fullWidth = false,
  accessibilityLabel,
  testID,
}: ChipProps): ReactElement {
  const palette = TONES[tone];
  const background = selected ? palette.active : palette.idle;
  const content = selected ? palette.activeContent : palette.idleContent;

  const body = (
    <View style={[styles.row, fullWidth ? styles.rowFull : null]}>
      {IconComponent === undefined ? null : (
        <IconComponent size={16} weight="duotone" color={content} duotoneColor={content} />
      )}
      <Text
        variant="label"
        style={{ color: content }}
        align={fullWidth ? 'center' : undefined}
        // Two lines only where the column is fixed and the label is not: a
        // period named "Último año" has to fit a quarter of a 360 px phone.
        numberOfLines={fullWidth ? 2 : 1}
      >
        {label}
      </Text>
    </View>
  );

  const shape = [
    styles.chip,
    { backgroundColor: background, borderColor: selected ? background : colors.border },
    fullWidth ? styles.full : null,
  ];

  if (onPress === undefined) {
    return (
      <View
        testID={testID}
        style={shape}
        accessibilityRole="text"
        accessibilityLabel={accessibilityLabel ?? label}
      >
        {body}
      </View>
    );
  }

  return (
    <PressableScale
      testID={testID}
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      disabled={disabled}
      onPress={onPress}
      haptic="light"
      style={[...shape, styles.pressable]}
    >
      {body}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  chip: {
    borderRadius: radius.sm,
    borderWidth: borderWidth.hairline,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    alignSelf: 'flex-start',
  },
  pressable: {
    // `PressableScale` floors this at 48 px. A chip looks smaller than that,
    // but a period selector is tapped as often as a button and gets the same
    // target (spec §6).
    justifyContent: 'center',
  },
  full: {
    alignSelf: 'stretch',
    alignItems: 'center',
    paddingHorizontal: spacing.xs,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  rowFull: {
    justifyContent: 'center',
  },
});
