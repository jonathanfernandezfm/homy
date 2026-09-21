import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { spacing } from '../../design/tokens';
import { Button } from '../atoms/button';
import { Text } from '../atoms/text';
import { CatMascot, type MascotPose } from '../illustrations/cat';
import { Sprig, type SprigKind } from '../illustrations/sprigs';

export interface EmptyStateProps {
  readonly title: string;
  readonly body: string;
  /** Which way the cat is sitting. `sleeping` for "nothing to do" (spec §6). */
  readonly pose?: MascotPose;
  readonly actionLabel?: string;
  readonly onAction?: () => void;
  /** A botanical behind the mascot; omitted keeps the state very quiet. */
  readonly sprig?: SprigKind | null;
  readonly testID?: string;
}

/**
 * What a screen shows when there is nothing to show. It is the friendliest
 * surface in the product, so it gets the mascot and a sprig — and it never
 * apologises or blames: "Nothing waiting. The house is in order."
 */
export function EmptyState({
  title,
  body,
  pose = 'sleeping',
  actionLabel,
  onAction,
  sprig = 'olive',
  testID,
}: EmptyStateProps): ReactElement {
  return (
    <View testID={testID} style={styles.wrapper}>
      <View style={styles.art}>
        {sprig === null ? null : (
          <View style={styles.sprig}>
            {/* Behind the mascot, so it stays under the cat: 0.5 on painted art
                competed with her (`illustrations/sprigs.tsx`). */}
            <Sprig kind={sprig} width={56} height={76} opacity={0.34} />
          </View>
        )}
        <CatMascot pose={pose} size={132} />
      </View>
      <View style={styles.copy}>
        <Text variant="heading" align="center">
          {title}
        </Text>
        <Text variant="body" tone="inkSoft" align="center">
          {body}
        </Text>
      </View>
      {actionLabel === undefined ? null : (
        <Button label={actionLabel} onPress={onAction} variant="secondary" />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    alignItems: 'center',
    gap: spacing.lg,
    paddingVertical: spacing.xxl,
    paddingHorizontal: spacing.lg,
    alignSelf: 'stretch',
  },
  art: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  sprig: {
    position: 'absolute',
    right: -28,
    bottom: -6,
  },
  copy: {
    gap: spacing.sm,
    maxWidth: 320,
  },
});
