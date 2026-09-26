import type { ReactElement } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import {
  borderWidth,
  colors,
  MIN_TOUCH_TARGET,
  radius,
  shadows,
  spacing,
} from '../../design/tokens';
import { IconTile } from '../atoms/icon-tile';
import { PointsBadge } from '../atoms/points-badge';
import { PressableScale } from '../atoms/pressable-scale';
import { Text } from '../atoms/text';
import { uiIcons } from '../icons/registry';

export interface TaskCardProps {
  /** A domain `iconKey`. */
  readonly iconKey: string;
  /** The chore's name, already translated. */
  readonly name: string;
  readonly points: number;
  /** "12 points", spelled out for a screen reader. */
  readonly pointsLabel: string;
  /** "Due today", "Was due yesterday". */
  readonly dueLabel: string;
  readonly overdue?: boolean;
  /** Whose turn it is, or that it is open to anyone. Omitted when neither. */
  readonly whoLabel?: string | null;
  /** One tap logs it — that is the whole product (spec §1). */
  readonly onLog: () => void;
  /** Long press opens the chore itself. */
  readonly onOpen?: () => void;
  /** True while the log is in flight. */
  readonly busy?: boolean;
  /** What the tap does, for a screen reader. */
  readonly logHint?: string;
  /** Position in the list, which decides the tile tint. */
  readonly index?: number;
  readonly testID?: string;
}

/**
 * One line of "Today": what is waiting, when it was waiting from, and whose turn
 * it is — and the tap that finishes it.
 *
 * The whole card is the button. A row with a separate "Done" button on the right
 * would be the obvious design and the wrong one: the card *is* the chore, there
 * is nothing else to do with it from here, and a 44 px target inside a 72 px row
 * is a smaller thing to hit than the row itself. Long press opens the chore, the
 * same gesture as the quick-log grid, so the two never have to be told apart.
 *
 * Overdue is drawn, not shouted: the due line turns terracotta and says when it
 * was due. No red badge, no count of days missed — "fairness without blame"
 * (spec §1) has to hold in the smallest component too.
 */
export function TaskCard({
  iconKey,
  name,
  points,
  pointsLabel,
  dueLabel,
  overdue = false,
  whoLabel,
  onLog,
  onOpen,
  busy = false,
  logHint,
  index = 0,
  testID,
}: TaskCardProps): ReactElement {
  const Check = uiIcons.check;
  const label = [name, dueLabel, whoLabel ?? '', pointsLabel]
    .filter((part) => part !== '')
    .join('. ');

  return (
    <PressableScale
      testID={testID}
      accessibilityLabel={label}
      accessibilityHint={logHint}
      accessibilityRole="button"
      accessibilityState={{ busy }}
      disabled={busy}
      onPress={onLog}
      onLongPress={onOpen}
      haptic="success"
      style={[styles.card, shadows.soft]}
    >
      <View
        style={styles.leading}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <IconTile iconKey={iconKey} index={index} size="sm" accessibilityLabel={name} />
      </View>

      <View
        style={styles.text}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <Text variant="bodyStrong" numberOfLines={2}>
          {name}
        </Text>
        <Text variant="caption" tone={overdue ? 'terracottaDeep' : 'inkSoft'}>
          {dueLabel}
        </Text>
        {whoLabel === null || whoLabel === undefined ? null : (
          <Text variant="caption" numberOfLines={1}>
            {whoLabel}
          </Text>
        )}
      </View>

      <View
        style={styles.trailing}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <PointsBadge
          points={points}
          size="md"
          accessibilityLabel={pointsLabel}
          style={styles.points}
        />
        <View style={styles.check}>
          {busy ? (
            <ActivityIndicator size="small" color={colors.onDark} />
          ) : (
            <Check size={20} weight="bold" color={colors.onDark} />
          )}
        </View>
      </View>
    </PressableScale>
  );
}

const CHECK_SIZE = 40;

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: MIN_TOUCH_TARGET + spacing.xl,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    backgroundColor: colors.paperRaised,
    borderRadius: radius.md,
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
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  points: {
    alignSelf: 'center',
  },
  check: {
    width: CHECK_SIZE,
    height: CHECK_SIZE,
    borderRadius: radius.full,
    backgroundColor: colors.forest,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
