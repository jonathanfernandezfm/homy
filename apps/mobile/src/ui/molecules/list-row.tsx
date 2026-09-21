import type { ReactElement, ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { borderWidth, colors, MIN_TOUCH_TARGET, radius, spacing } from '../../design/tokens';
import { PressableScale } from '../atoms/pressable-scale';
import { Text } from '../atoms/text';
import { uiIcons } from '../icons/registry';

export interface ListRowProps {
  readonly title: string;
  readonly subtitle?: string;
  /** Avatar, icon tile, anything square on the left. */
  readonly leading?: ReactNode;
  /** Points badge, chip, switch. Replaced by a chevron when `onPress` is set. */
  readonly trailing?: ReactNode;
  readonly onPress?: () => void;
  readonly disabled?: boolean;
  /** Defaults to "title, subtitle". */
  readonly accessibilityLabel?: string;
  readonly accessibilityHint?: string;
  readonly showChevron?: boolean;
  readonly testID?: string;
}

/**
 * One line in any list: a member, a chore, a setting, a ledger entry. It is the
 * workhorse of the app, so it does exactly one layout — leading · text ·
 * trailing — and refuses to grow options for anything else.
 *
 * Pressable rows carry the whole row as one accessibility node; the trailing
 * content is hidden from the reader because a chevron is not news.
 */
export function ListRow({
  title,
  subtitle,
  leading,
  trailing,
  onPress,
  disabled = false,
  accessibilityLabel,
  accessibilityHint,
  showChevron = true,
  testID,
}: ListRowProps): ReactElement {
  const Chevron = uiIcons.chevronRight;
  const label = accessibilityLabel ?? (subtitle === undefined ? title : `${title}, ${subtitle}`);

  const body = (
    <>
      {leading === undefined ? null : (
        // The row's own label already says what it is; the avatar or tile beside
        // it repeats that, so it is hidden rather than announced twice.
        <View
          style={styles.leading}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          {leading}
        </View>
      )}
      <View style={styles.text}>
        {/*
         * Two lines, not one. A row's text column is whatever the leading tile
         * and the trailing badge leave behind, and on a 360 px phone that is
         * narrow enough for a five-word chore name to end in an ellipsis. A
         * name that wraps is still a name; a truncated one is a guess.
         */}
        <Text variant="bodyStrong" numberOfLines={2}>
          {title}
        </Text>
        {subtitle === undefined ? null : (
          <Text variant="caption" numberOfLines={2}>
            {subtitle}
          </Text>
        )}
      </View>
      {trailing === undefined ? null : (
        <View
          style={styles.trailing}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          {trailing}
        </View>
      )}
      {onPress !== undefined && showChevron ? (
        <Chevron size={18} weight="bold" color={colors.inkFaint} />
      ) : null}
    </>
  );

  if (onPress === undefined) {
    return (
      <View testID={testID} accessible accessibilityLabel={label} style={styles.row}>
        {body}
      </View>
    );
  }

  return (
    <PressableScale
      testID={testID}
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      haptic="light"
      style={styles.row}
    >
      {body}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: MIN_TOUCH_TARGET + spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.paperRaised,
    borderRadius: radius.sm,
    borderWidth: borderWidth.hairline,
    borderColor: colors.border,
    alignSelf: 'stretch',
  },
  leading: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    flex: 1,
    gap: 2,
  },
  trailing: {
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
});
