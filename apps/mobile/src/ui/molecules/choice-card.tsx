import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { borderWidth, colors, radius, shadows, spacing } from '../../design/tokens';
import { PressableScale } from '../atoms/pressable-scale';
import { Text } from '../atoms/text';
import { type Icon, uiIcons } from '../icons/registry';

export type ChoiceTone = 'sage' | 'teal';

export interface ChoiceCardProps {
  readonly title: string;
  readonly body: string;
  readonly icon: Icon;
  readonly onPress: () => void;
  readonly tone?: ChoiceTone;
  readonly disabled?: boolean;
  /** Defaults to "title. body". */
  readonly accessibilityLabel?: string;
  readonly testID?: string;
}

const TONES: Readonly<Record<ChoiceTone, { readonly tile: string; readonly glyph: string }>> = {
  sage: { tile: colors.sage100, glyph: colors.forest },
  teal: { tile: colors.teal100, glyph: colors.teal700 },
};

const TILE = 56;

/**
 * One of two or three roads a screen offers: "start a home" beside "join with a
 * code", later "create another" beside "switch".
 *
 * Bigger than a `ListRow` on purpose — these are decisions, not entries in a
 * list, and each carries a line explaining what it leads to. The whole card is
 * one accessibility node, so a screen reader hears the choice and its
 * consequence together rather than a title, then a chevron, then a paragraph.
 */
export function ChoiceCard({
  title,
  body,
  icon: IconComponent,
  onPress,
  tone = 'sage',
  disabled = false,
  accessibilityLabel,
  testID,
}: ChoiceCardProps): ReactElement {
  const palette = TONES[tone];
  const Chevron = uiIcons.chevronRight;

  return (
    <PressableScale
      testID={testID}
      accessibilityLabel={accessibilityLabel ?? `${title}. ${body}`}
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      haptic="light"
      style={[styles.card, shadows.soft]}
    >
      <View style={[styles.tile, { backgroundColor: palette.tile }]}>
        <IconComponent
          size={28}
          weight="duotone"
          color={palette.glyph}
          duotoneColor={palette.glyph}
          duotoneOpacity={0.3}
        />
      </View>
      <View style={styles.text}>
        <Text variant="heading" numberOfLines={2}>
          {title}
        </Text>
        <Text variant="caption" numberOfLines={3}>
          {body}
        </Text>
      </View>
      <Chevron size={20} weight="bold" color={colors.inkFaint} />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    padding: spacing.lg,
    borderRadius: radius.md,
    borderWidth: borderWidth.hairline,
    borderColor: colors.border,
    backgroundColor: colors.paperRaised,
    alignSelf: 'stretch',
  },
  tile: {
    width: TILE,
    height: TILE,
    borderRadius: radius.lg,
    borderWidth: borderWidth.hairline,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    flex: 1,
    gap: 2,
  },
});
