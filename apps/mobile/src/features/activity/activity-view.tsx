import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { RefreshControl, StyleSheet, View } from 'react-native';
import { colors, spacing } from '../../design/tokens';
import { Button } from '../../ui/atoms/button';
import { Divider } from '../../ui/atoms/divider';
import { Skeleton } from '../../ui/atoms/skeleton';
import { Text } from '../../ui/atoms/text';
import { EmptyState } from '../../ui/molecules/empty-state';
import { InlineNotice } from '../../ui/molecules/inline-notice';
import { SectionHeader } from '../../ui/molecules/section-header';
import { Screen } from '../../ui/organisms/screen';
import { FeedEntry, type FeedEntryProps } from './feed-entry';

/**
 * The activity feed, drawn.
 *
 * No queries, no mutations, no router: every sentence arrives translated and
 * every tap is a callback, the same split Home uses. What this file still uses
 * `t` for is its own furniture — the header, the empty state, the two words at
 * the end of the list.
 */

export type FeedState = 'loading' | 'error' | 'ready';

export interface FeedEntryModel extends FeedEntryProps {
  readonly key: string;
}

export interface FeedDayModel {
  readonly key: string;
  /** "Today", "Yesterday", "Fri 18 Sep". */
  readonly heading: string;
  readonly entries: readonly FeedEntryModel[];
}

export interface ActivityViewProps {
  readonly state: FeedState;
  readonly days: readonly FeedDayModel[];
  /** A kudos or an undo that did not go through, already worded. */
  readonly notice: string | null;
  /** Something that did go through, and is worth a quiet word. */
  readonly confirmation: string | null;
  readonly hasMore: boolean;
  readonly loadingMore: boolean;
  readonly refreshing: boolean;
  readonly onLoadMore: () => void;
  readonly onRefresh: () => void;
  readonly onRetry: () => void;
}

export function ActivityView({
  state,
  days,
  notice,
  confirmation,
  hasMore,
  loadingMore,
  refreshing,
  onLoadMore,
  onRefresh,
  onRetry,
}: ActivityViewProps): ReactElement {
  const { t } = useTranslation();
  const empty = state === 'ready' && days.length === 0;

  return (
    <Screen
      sprig="fern"
      testID="screen-activity"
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
        <SectionHeader title={t('activity.title')} caption={t('activity.caption')} />

        {confirmation === null ? null : (
          <InlineNotice tone="success" message={confirmation} testID="activity-confirmation" />
        )}
        {notice === null ? null : (
          <InlineNotice tone="danger" message={notice} testID="activity-notice" />
        )}

        {state === 'loading' ? <EntrySkeletons /> : null}

        {state === 'error' ? (
          <View style={styles.section}>
            <InlineNotice
              tone="danger"
              message={t('activity.loadFailed')}
              testID="activity-error"
            />
            <Button label={t('common.retry')} onPress={onRetry} variant="secondary" />
          </View>
        ) : null}

        {empty ? (
          <EmptyState
            title={t('activity.emptyTitle')}
            body={t('activity.emptyBody')}
            pose="sleeping"
            sprig={null}
            testID="activity-empty"
          />
        ) : null}

        {days.map((day) => (
          <View key={day.key} style={styles.section} testID={`activity-day-${day.key}`}>
            <Divider label={day.heading} />
            {day.entries.map((entry, index) => (
              <FeedEntry
                key={entry.key}
                iconKey={entry.iconKey}
                choreName={entry.choreName}
                meta={entry.meta}
                source={entry.source}
                points={entry.points}
                pointsLabel={entry.pointsLabel}
                readout={entry.readout}
                kudos={entry.kudos}
                undo={entry.undo}
                index={index}
                testID={entry.testID ?? `activity-entry-${entry.key}`}
              />
            ))}
          </View>
        ))}

        {state === 'ready' && days.length > 0 ? (
          hasMore ? (
            <Button
              label={t('activity.older')}
              onPress={onLoadMore}
              variant="secondary"
              loading={loadingMore}
              testID="activity-load-more"
            />
          ) : (
            <Text variant="caption" align="center" testID="activity-end">
              {t('activity.end')}
            </Text>
          )
        ) : null}
      </View>
    </Screen>
  );
}

function EntrySkeletons(): ReactElement {
  return (
    <View style={styles.section}>
      <Skeleton height={92} radiusToken="md" />
      <Skeleton height={92} radiusToken="md" />
      <Skeleton height={92} radiusToken="md" />
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    gap: spacing.xl,
  },
  section: {
    gap: spacing.sm,
  },
});
