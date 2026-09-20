import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { spacing } from '../../design/tokens';
import { Button } from '../../ui/atoms/button';
import { Card } from '../../ui/atoms/card';
import { Chip } from '../../ui/atoms/chip';
import { Divider } from '../../ui/atoms/divider';
import { PointsBadge } from '../../ui/atoms/points-badge';
import { Skeleton } from '../../ui/atoms/skeleton';
import { Text } from '../../ui/atoms/text';
import { EmptyState } from '../../ui/molecules/empty-state';
import { InlineNotice } from '../../ui/molecules/inline-notice';
import { QuickLogTile } from '../../ui/molecules/quick-log-tile';
import { SectionHeader } from '../../ui/molecules/section-header';
import { TaskCard } from '../../ui/molecules/task-card';
import { Screen } from '../../ui/organisms/screen';

/**
 * Home, drawn. No queries, no mutations, no router — every string it shows that
 * depends on data arrives translated, and every tap is a callback.
 *
 * The container builds these models, because deciding that a task is "due
 * yesterday" rather than "1 day late" is copy, and copy belongs with the
 * translator function (`today-labels.ts`). What this file still uses `t` for is
 * its own furniture: section titles, the two group rules, the empty states — text
 * that is part of the layout rather than part of the data.
 */

export type SectionState = 'loading' | 'error' | 'ready';

export interface TodayCardModel {
  readonly key: string;
  readonly iconKey: string;
  /** Translated. */
  readonly name: string;
  readonly points: number;
  readonly pointsLabel: string;
  readonly dueLabel: string;
  readonly overdue: boolean;
  readonly whoLabel: string | null;
  readonly busy: boolean;
  readonly onLog: () => void;
  readonly onOpen: () => void;
}

export interface QuickLogModel {
  readonly key: string;
  readonly iconKey: string;
  /** Translated. */
  readonly label: string;
  readonly points: number;
  readonly pointsLabel: string;
  readonly busy: boolean;
  readonly onLog: () => void;
  readonly onOpen: () => void;
}

export interface HomeViewProps {
  readonly greeting: string;
  /** The home being looked at. `null` while it is still loading. */
  readonly householdName: string | null;
  /** The reader's points, already including anything in flight. */
  readonly balance: number | null;
  readonly today: {
    readonly state: SectionState;
    readonly mine: readonly TodayCardModel[];
    readonly others: readonly TodayCardModel[];
    readonly overdueCount: number;
  };
  readonly chores: {
    readonly state: SectionState;
    readonly tiles: readonly QuickLogModel[];
  };
  readonly onRetry: () => void;
  /** Into "Your chores" — the editor, the archive and the sticker sheet. */
  readonly onManageChores: () => void;
}

export function HomeView({
  greeting,
  householdName,
  balance,
  today,
  chores,
  onRetry,
  onManageChores,
}: HomeViewProps): ReactElement {
  const { t } = useTranslation();
  const nothingToday = today.state === 'ready' && today.mine.length + today.others.length === 0;

  return (
    <Screen sprig="olive" testID="screen-home">
      <View style={styles.page}>
        <View style={styles.header}>
          <Text variant="title" testID="home-greeting">
            {greeting}
          </Text>
          {householdName === null ? null : (
            <Chip label={householdName} tone="sage" testID="home-household" />
          )}
        </View>

        <Card tone="sage" padding="lg">
          <View style={styles.points}>
            <View style={styles.pointsText}>
              <Text variant="label">{t('home.myPoints')}</Text>
              <Text variant="caption">{t('home.pointsCaption')}</Text>
            </View>
            {balance === null ? (
              <Skeleton width={64} height={32} radiusToken="full" />
            ) : (
              <PointsBadge
                points={balance}
                size="lg"
                accessibilityLabel={t('common.points', { count: balance })}
                testID="home-balance"
              />
            )}
          </View>
        </Card>

        <View style={styles.section}>
          <SectionHeader
            title={t('home.todayTitle')}
            caption={t('home.todayCaption')}
            action={
              today.overdueCount > 0 ? (
                <Chip
                  label={t('home.overdueCount', { count: today.overdueCount })}
                  tone="terracotta"
                  testID="home-overdue-count"
                />
              ) : undefined
            }
          />

          {today.state === 'loading' ? <RowSkeletons /> : null}

          {today.state === 'error' ? (
            <View style={styles.section}>
              <InlineNotice
                tone="danger"
                message={t('home.loadFailed')}
                testID="home-today-error"
              />
              <Button label={t('common.retry')} onPress={onRetry} variant="secondary" />
            </View>
          ) : null}

          {nothingToday ? (
            <EmptyState
              title={t('home.emptyTodayTitle')}
              body={t('home.emptyTodayBody')}
              pose="sleeping"
              sprig={null}
              testID="home-today-empty"
            />
          ) : null}

          {today.state === 'ready' && today.mine.length > 0 ? (
            <View style={styles.list} testID="home-today-mine">
              {today.others.length > 0 ? <Divider label={t('home.groupMine')} /> : null}
              {today.mine.map((item, index) => (
                <TaskCard
                  key={item.key}
                  iconKey={item.iconKey}
                  name={item.name}
                  points={item.points}
                  pointsLabel={item.pointsLabel}
                  dueLabel={item.dueLabel}
                  overdue={item.overdue}
                  whoLabel={item.whoLabel}
                  onLog={item.onLog}
                  onOpen={item.onOpen}
                  busy={item.busy}
                  logHint={t('home.logHint')}
                  index={index}
                  testID={`task-${item.key}`}
                />
              ))}
            </View>
          ) : null}

          {today.state === 'ready' && today.others.length > 0 ? (
            <View style={styles.list} testID="home-today-others">
              <Divider label={t('home.groupOthers')} />
              {today.others.map((item, index) => (
                <TaskCard
                  key={item.key}
                  iconKey={item.iconKey}
                  name={item.name}
                  points={item.points}
                  pointsLabel={item.pointsLabel}
                  dueLabel={item.dueLabel}
                  overdue={item.overdue}
                  whoLabel={item.whoLabel}
                  onLog={item.onLog}
                  onOpen={item.onOpen}
                  busy={item.busy}
                  logHint={t('home.logHint')}
                  index={index + today.mine.length}
                  testID={`task-${item.key}`}
                />
              ))}
            </View>
          ) : null}
        </View>

        <View style={styles.section}>
          <SectionHeader
            title={t('home.quickLogTitle')}
            caption={t('home.quickLogCaption')}
            action={
              <Button
                label={t('home.manage')}
                onPress={onManageChores}
                variant="ghost"
                accessibilityHint={t('home.manageHint')}
                testID="home-manage-chores"
              />
            }
          />

          {chores.state === 'loading' ? <TileSkeletons /> : null}

          {chores.state === 'error' ? (
            <InlineNotice tone="danger" message={t('home.loadFailed')} testID="home-chores-error" />
          ) : null}

          {chores.state === 'ready' && chores.tiles.length === 0 ? (
            <EmptyState
              title={t('home.emptyChoresTitle')}
              body={t('home.emptyChoresBody')}
              pose="peeking"
              sprig={null}
              actionLabel={t('chores.newChore')}
              onAction={onManageChores}
              testID="home-chores-empty"
            />
          ) : null}

          {chores.state === 'ready' && chores.tiles.length > 0 ? (
            <View style={styles.grid} testID="home-quick-log">
              {chores.tiles.map((tile, index) => (
                <QuickLogTile
                  key={tile.key}
                  iconKey={tile.iconKey}
                  label={tile.label}
                  points={tile.points}
                  pointsLabel={tile.pointsLabel}
                  onPress={tile.onLog}
                  onLongPress={tile.onOpen}
                  busy={tile.busy}
                  // Long press is invisible otherwise, so the hint carries both.
                  hint={`${t('home.logHint')}. ${t('home.openChoreHint')}`}
                  index={index}
                  testID={`quick-log-${tile.key}`}
                />
              ))}
            </View>
          ) : null}
        </View>
      </View>
    </Screen>
  );
}

function RowSkeletons(): ReactElement {
  return (
    <View style={styles.list}>
      <Skeleton height={76} radiusToken="md" />
      <Skeleton height={76} radiusToken="md" />
    </View>
  );
}

const TILE_PLACEHOLDERS = [0, 1, 2, 3, 4, 5];

function TileSkeletons(): ReactElement {
  return (
    <View style={styles.grid}>
      {TILE_PLACEHOLDERS.map((slot) => (
        <Skeleton key={slot} width={72} height={72} radiusToken="lg" />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    gap: spacing.xl,
  },
  header: {
    gap: spacing.sm,
    alignItems: 'flex-start',
  },
  points: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  pointsText: {
    flex: 1,
    gap: 2,
  },
  section: {
    gap: spacing.md,
  },
  list: {
    gap: spacing.sm,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
});
