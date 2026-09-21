import type { ReactElement } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { colors, spacing } from '../../design/tokens';
import { Button } from '../../ui/atoms/button';
import { Text } from '../../ui/atoms/text';
import { uiIcons } from '../../ui/icons/registry';
import { CatMascot } from '../../ui/illustrations/cat';
import { SectionHeader } from '../../ui/molecules/section-header';
import { Screen } from '../../ui/organisms/screen';

export interface ConnectionScreenProps {
  /** `waiting` is still hopeful; `unreachable` has given up and offers a retry. */
  readonly variant: 'waiting' | 'unreachable';
  readonly title: string;
  readonly body: string;
  readonly caption?: string;
  readonly retryLabel: string;
  readonly onRetry: () => void;
  readonly testID?: string;
}

/**
 * What the app shows while it cannot tell whether anybody is signed in.
 *
 * Before T8 the gate rendered `null` here with no timeout, which against a
 * self-hosted API that does not answer — a wrong `EXPO_PUBLIC_API_URL`, a
 * container still starting, a laptop that went to sleep — is an app that never
 * leaves the splash screen and gives no way out.
 *
 * Presentational: every string arrives translated, and the retry is the caller's
 * to define (`session-gate.tsx` refetches the session and the household list).
 */
export function ConnectionScreen({
  variant,
  title,
  body,
  caption,
  retryLabel,
  onRetry,
  testID,
}: ConnectionScreenProps): ReactElement {
  const waiting = variant === 'waiting';

  return (
    <Screen sprig="olive" testID={testID}>
      <View style={styles.wrapper}>
        {/*
         * The calico either way. `sleeping` is only painted for her, and the
         * cat should not change identity when the wait turns into a failure.
         */}
        <CatMascot pose={waiting ? 'sleeping' : 'sitting'} cat="calico" size={148} />
        <View style={styles.copy}>
          <SectionHeader title={title} caption={caption} />
          <Text variant="body" tone="inkSoft">
            {body}
          </Text>
        </View>
        {waiting ? (
          <ActivityIndicator
            size="small"
            color={colors.forest}
            accessibilityLabel={title}
            accessibilityRole="progressbar"
          />
        ) : (
          <Button
            label={retryLabel}
            onPress={onRetry}
            icon={uiIcons.undo}
            size="lg"
            testID="connection-retry"
          />
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xl,
    paddingBottom: spacing.xxxl,
  },
  copy: {
    gap: spacing.md,
    alignSelf: 'stretch',
  },
});
