import type { ReactElement, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { CHORE_COLUMN_MIN_WIDTH } from '../../design/layout';
import { spacing, tileSize } from '../../design/tokens';
import { Button } from '../../ui/atoms/button';
import { Card } from '../../ui/atoms/card';
import { Chip } from '../../ui/atoms/chip';
import { Divider } from '../../ui/atoms/divider';
import { PointsBadge } from '../../ui/atoms/points-badge';
import { PressableScale } from '../../ui/atoms/pressable-scale';
import { Skeleton } from '../../ui/atoms/skeleton';
import { Text } from '../../ui/atoms/text';
import { uiIcons } from '../../ui/icons/registry';
import { EmptyState } from '../../ui/molecules/empty-state';
import { InlineNotice } from '../../ui/molecules/inline-notice';
import { QuickLogTile } from '../../ui/molecules/quick-log-tile';
import { SectionHeader } from '../../ui/molecules/section-header';
import { TaskCard } from '../../ui/molecules/task-card';
import { Screen } from '../../ui/organisms/screen';
import { TileGrid } from '../../ui/organisms/tile-grid';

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
  /**
   * The way out of a turn you cannot take: spend points, hand it to the next
   * person (spec §3.1). Only on your own turn of a chore that takes turns —
   * `pass-preview.ts` decides that — and `null` everywhere else.
   *
   * Drawn *beside* the card rather than inside it, on purpose. The card is one
   * big button that logs the chore, and a second button nested inside it would
   * fire both on the web build, where a click bubbles.
   */
  readonly pass: TodayPassModel | null;
}

export interface TodayPassModel {
  readonly label: string;
  readonly hint: string;
  readonly onPress: () => void;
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
  /**
   * A short word about something that just happened away from a list — a turn
   * passed on, or a refusal the sheet could not keep. Cleared by the container.
   */
  readonly notice: { readonly tone: 'success' | 'danger'; readonly message: string } | null;
  readonly onRetry: () => void;
  /** The household pill: into the switcher, where another home can be picked. */
  readonly onSwitchHousehold: () => void;
  /** Into "Your chores" — the editor, the archive and the sticker sheet. */
  readonly onManageChores: () => void;
  /** Into the points ledger: every point earned and spent. */
  readonly onOpenPoints: () => void;
  /** Into "Plan your day": tick chores and put them into Today. */
  readonly onPlanDay: () => void;
  /** The pass confirmation, when one is open. Rendered over everything. */
  readonly passSheet?: ReactNode;
}

export function HomeView({
  greeting,
  householdName,
  balance,
  today,
  chores,
  notice,
  onRetry,
  onSwitchHousehold,
  onManageChores,
  onOpenPoints,
  onPlanDay,
  passSheet,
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
            /**
             * The pill is the household switcher (spec §6): one tap to look at
             * another home, or to start one. `Chip` carries its own pressable
             * and accessibility role when it is given an `onPress`, so this is
             * a button rather than a label with a tap handler bolted on.
             */
            <Chip
              label={householdName}
              tone="sage"
              onPress={onSwitchHousehold}
              accessibilityLabel={`${householdName}. ${t('home.switchHint')}`}
              testID="home-household"
            />
          )}
        </View>

        {notice === null ? null : (
          <InlineNotice tone={notice.tone} message={notice.message} testID="home-notice" />
        )}

        <PressableScale
          accessibilityLabel={
            balance === null
              ? t('home.myPoints')
              : `${t('home.myPoints')}, ${t('common.points', { count: balance })}`
          }
          accessibilityHint={t('points.openHint')}
          accessibilityRole="button"
          onPress={onOpenPoints}
          haptic="light"
          testID="home-open-points"
        >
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
        </PressableScale>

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

          {/*
           * Under the header rather than in its action slot, which the overdue
           * count already holds: the two side by side leave the headword a
           * stub on a narrow phone. A quiet outlined button, not a primary —
           * logging what is already here is still the main thing on Home.
           */}
          <View style={styles.planRow}>
            <Button
              label={t('home.planDay')}
              onPress={onPlanDay}
              variant="secondary"
              icon={uiIcons.plan}
              accessibilityHint={t('home.planDayHint')}
              testID="home-plan-day"
            />
          </View>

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
              <TodayGroup items={today.mine} startIndex={0} logHint={t('home.logHint')} />
            </View>
          ) : null}

          {today.state === 'ready' && today.others.length > 0 ? (
            <View style={styles.list} testID="home-today-others">
              <Divider label={t('home.groupOthers')} />
              <TodayGroup
                items={today.others}
                startIndex={today.mine.length}
                logHint={t('home.logHint')}
              />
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
            <TileGrid minColumnWidth={CHORE_COLUMN_MIN_WIDTH} testID="home-quick-log">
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
            </TileGrid>
          ) : null}
        </View>

        {passSheet}
      </View>
    </Screen>
  );
}

/**
 * One half of Today. The pass action sits under its card as a sibling, never
 * inside it: `TaskCard` is itself the button that logs the chore, and a nested
 * pressable would fire both handlers on the web build, where a click bubbles up
 * the DOM. A quiet ghost row underneath is also the right weight for it —
 * logging is the ordinary thing, passing is the exception.
 *
 * Being a sibling is a fact about the DOM, though, not a licence to float: the
 * row is tucked hard against the bottom of its own card and indented to start
 * under the chore's *name*, so the eye reads it as that line's second option.
 * Right-aligned in the middle of the gap it belonged to neither card.
 */
function TodayGroup({
  items,
  startIndex,
  logHint,
}: {
  readonly items: readonly TodayCardModel[];
  readonly startIndex: number;
  readonly logHint: string;
}): ReactElement {
  return (
    <>
      {items.map((item, index) => (
        <View key={item.key} style={styles.taskGroup}>
          <TaskCard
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
            logHint={logHint}
            index={startIndex + index}
            testID={`task-${item.key}`}
          />
          {item.pass === null ? null : (
            <View style={styles.passRow}>
              <Button
                label={item.pass.label}
                onPress={item.pass.onPress}
                variant="ghost"
                accessibilityHint={item.pass.hint}
                testID={`task-pass-${item.key}`}
              />
            </View>
          )}
        </View>
      ))}
    </>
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
    <TileGrid minColumnWidth={CHORE_COLUMN_MIN_WIDTH} align="center">
      {TILE_PLACEHOLDERS.map((slot) => (
        <Skeleton key={slot} width={tileSize.md} height={tileSize.md} radiusToken="lg" />
      ))}
    </TileGrid>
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
    // Wider than the nothing between a card and its own pass row, so a group
    // reads as one unit with air around it rather than as three loose things.
    gap: spacing.lg,
  },
  taskGroup: {
    // Flush, and no further: a negative margin would tuck the label closer
    // still, but it would also lay the pass button's touch area over the bottom
    // of the card — and the card *is* the log button. Passing a turn by aiming
    // at "done" is not a trade worth eight pixels.
    gap: 0,
  },
  planRow: {
    alignItems: 'flex-start',
  },
  passRow: {
    alignItems: 'flex-start',
    // Lines the label up with the chore's name: the card's own padding plus its
    // icon tile plus the gap after it, less the ghost button's own padding.
    paddingLeft: spacing.md + tileSize.sm + spacing.md - spacing.lg,
    // Holds the next card off, so the row is plainly nearer the one above it.
    paddingBottom: spacing.xs,
  },
});
