import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { RefreshControl, StyleSheet, View } from 'react-native';
import { colors, spacing } from '../../design/tokens';
import { Button } from '../../ui/atoms/button';
import { Card } from '../../ui/atoms/card';
import { Divider } from '../../ui/atoms/divider';
import { IconTile } from '../../ui/atoms/icon-tile';
import { PointsBadge } from '../../ui/atoms/points-badge';
import { Skeleton } from '../../ui/atoms/skeleton';
import { Text } from '../../ui/atoms/text';
import { EmptyState } from '../../ui/molecules/empty-state';
import { InlineNotice } from '../../ui/molecules/inline-notice';
import { SectionHeader } from '../../ui/molecules/section-header';
import { Screen } from '../../ui/organisms/screen';

/** The ledger, drawn. Numbers and sentences arrive ready; nothing is decided here. */

export type LedgerState = 'loading' | 'error' | 'ready';

export interface LedgerEntryModel {
  readonly key: string;
  readonly iconKey: string;
  /** "Logged the dishes", "Passed a chore on". */
  readonly title: string;
  readonly time: string;
  readonly delta: number;
  /** "10 points in", spelled out — a minus sign is not read aloud reliably. */
  readonly deltaLabel: string;
}

export interface LedgerDayModel {
  readonly key: string;
  readonly heading: string;
  /** "+30 · −20" for the day, or `null` when nothing went out. */
  readonly totals: string;
  readonly entries: readonly LedgerEntryModel[];
}

export interface LedgerViewProps {
  readonly state: LedgerState;
  readonly balance: number | null;
  readonly balanceLabel: string;
  readonly days: readonly LedgerDayModel[];
  readonly hasMore: boolean;
  readonly loadingMore: boolean;
  readonly refreshing: boolean;
  readonly onLoadMore: () => void;
  readonly onRefresh: () => void;
  readonly onRetry: () => void;
  readonly onBack: () => void;
}

export function LedgerView({
  state,
  balance,
  balanceLabel,
  days,
  hasMore,
  loadingMore,
  refreshing,
  onLoadMore,
  onRefresh,
  onRetry,
  onBack,
}: LedgerViewProps): ReactElement {
  const { t } = useTranslation();
  const empty = state === 'ready' && days.length === 0;

  return (
    <Screen
      sprig="olive"
      testID="screen-points"
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          tintColor={colors.sage800}
          colors={[colors.sage800]}
        />
      }
    >
      <View style={styles.page}>
        <SectionHeader
          title={t('points.title')}
          caption={t('points.caption')}
          action={
            <Button
              label={t('common.back')}
              onPress={onBack}
              variant="ghost"
              testID="points-back"
            />
          }
        />

        <Card tone="sage" padding="lg" testID="points-balance">
          <View style={styles.balanceRow}>
            <View style={styles.balanceText}>
              <Text variant="label">{t('points.balanceTitle')}</Text>
              <Text variant="caption">{t('home.pointsCaption')}</Text>
            </View>
            {balance === null ? (
              <Skeleton width={64} height={32} radiusToken="full" />
            ) : (
              <PointsBadge points={balance} size="lg" accessibilityLabel={balanceLabel} />
            )}
          </View>
        </Card>

        {state === 'loading' ? <RowSkeletons /> : null}

        {state === 'error' ? (
          <View style={styles.section}>
            <InlineNotice tone="danger" message={t('points.loadFailed')} testID="points-error" />
            <Button label={t('common.retry')} onPress={onRetry} variant="secondary" />
          </View>
        ) : null}

        {empty ? (
          <EmptyState
            title={t('points.emptyTitle')}
            body={t('points.emptyBody')}
            pose="peeking"
            sprig={null}
            testID="points-empty"
          />
        ) : null}

        {days.length === 0 ? null : (
          <View style={styles.section}>
            <SectionHeader title={t('points.ledgerTitle')} caption={t('points.ledgerCaption')} />
            {days.map((day) => (
              <View key={day.key} style={styles.section} testID={`points-day-${day.key}`}>
                <Divider label={day.heading} />
                <Text variant="caption">{day.totals}</Text>
                {day.entries.map((entry, index) => (
                  <View
                    key={entry.key}
                    style={styles.row}
                    accessible
                    accessibilityRole="text"
                    accessibilityLabel={`${entry.title}. ${entry.time}. ${entry.deltaLabel}`}
                    testID={`points-entry-${entry.key}`}
                  >
                    <View
                      accessibilityElementsHidden
                      importantForAccessibility="no-hide-descendants"
                    >
                      <IconTile
                        iconKey={entry.iconKey}
                        index={index}
                        size="sm"
                        accessibilityLabel={entry.title}
                      />
                    </View>
                    <View style={styles.rowText}>
                      <Text variant="bodyStrong" numberOfLines={2}>
                        {entry.title}
                      </Text>
                      <Text variant="caption">{entry.time}</Text>
                    </View>
                    <View
                      accessibilityElementsHidden
                      importantForAccessibility="no-hide-descendants"
                    >
                      <PointsBadge
                        points={entry.delta}
                        signed={entry.delta > 0}
                        size="sm"
                        tone={entry.delta < 0 ? 'quiet' : 'marigold'}
                        accessibilityLabel={entry.deltaLabel}
                      />
                    </View>
                  </View>
                ))}
              </View>
            ))}
          </View>
        )}

        {state === 'ready' && days.length > 0 ? (
          hasMore ? (
            <Button
              label={t('common.showMore')}
              onPress={onLoadMore}
              variant="secondary"
              loading={loadingMore}
              testID="points-load-more"
            />
          ) : (
            <Text variant="caption" align="center" testID="points-end">
              {t('activity.end')}
            </Text>
          )
        ) : null}
      </View>
    </Screen>
  );
}

function RowSkeletons(): ReactElement {
  return (
    <View style={styles.section}>
      <Skeleton height={56} radiusToken="sm" />
      <Skeleton height={56} radiusToken="sm" />
      <Skeleton height={56} radiusToken="sm" />
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    gap: spacing.xl,
  },
  section: {
    gap: spacing.md,
  },
  balanceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  balanceText: {
    flex: 1,
    gap: 2,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  rowText: {
    flex: 1,
    gap: 2,
  },
});
