import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { borderWidth, colors, radius, spacing } from '../../design/tokens';
import { Text } from '../atoms/text';
import { type Icon, uiIcons } from '../icons/registry';

export type NoticeTone = 'info' | 'success' | 'warning' | 'danger';

export interface InlineNoticeProps {
  readonly message: string;
  readonly tone?: NoticeTone;
  readonly title?: string;
  /** Overrides the tone's icon. */
  readonly icon?: Icon;
  readonly testID?: string;
}

interface NoticePalette {
  readonly background: string;
  readonly border: string;
  readonly content: string;
  readonly icon: Icon;
}

const TONES: Readonly<Record<NoticeTone, NoticePalette>> = {
  info: {
    background: colors.teal100,
    border: colors.teal300,
    content: '#20504F',
    icon: uiIcons.bell,
  },
  success: {
    background: colors.sage100,
    border: colors.sage300,
    content: colors.forest,
    icon: uiIcons.check,
  },
  warning: {
    background: '#F6E3C4',
    border: colors.marigold,
    content: '#7A4F12',
    icon: uiIcons.warning,
  },
  danger: {
    background: '#F4D9D1',
    border: colors.terracotta,
    content: '#8A2F1B',
    icon: uiIcons.warning,
  },
};

/**
 * The quiet half of feedback: a message that belongs to a place on the screen
 * — a failed sign-in above the form, an offline banner above a list. The loud
 * half is `Toast`, which belongs to a moment rather than a place.
 *
 * `accessibilityLiveRegion="polite"` means a notice that appears after a failed
 * action is announced without stealing focus from the field being corrected.
 */
export function InlineNotice({
  message,
  tone = 'info',
  title,
  icon,
  testID,
}: InlineNoticeProps): ReactElement {
  const palette = TONES[tone];
  const IconComponent = icon ?? palette.icon;

  return (
    <View
      testID={testID}
      accessible
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      accessibilityLabel={title === undefined ? message : `${title}. ${message}`}
      style={[styles.base, { backgroundColor: palette.background, borderColor: palette.border }]}
    >
      <IconComponent
        size={20}
        weight="duotone"
        color={palette.content}
        duotoneColor={palette.content}
      />
      <View style={styles.text}>
        {title === undefined ? null : (
          <Text variant="label" style={{ color: palette.content }}>
            {title}
          </Text>
        )}
        <Text variant="body" style={{ color: palette.content }}>
          {message}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.sm,
    borderWidth: borderWidth.hairline,
    alignSelf: 'stretch',
  },
  text: {
    flex: 1,
    gap: 2,
  },
});
