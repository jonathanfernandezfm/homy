import type { FairnessLabel } from '@hofy/domain';
import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { RefreshControl, StyleSheet, useWindowDimensions, View } from 'react-native';
import { contentInnerWidth } from '../../design/layout';
import { colors, spacing, tileSize } from '../../design/tokens';
import { Avatar } from '../../ui/atoms/avatar';
import { Button } from '../../ui/atoms/button';
import { Card } from '../../ui/atoms/card';
import { IconTile } from '../../ui/atoms/icon-tile';
import { PointsBadge } from '../../ui/atoms/points-badge';
import { Skeleton } from '../../ui/atoms/skeleton';
import { Text } from '../../ui/atoms/text';
import { BalanceGauge } from '../../ui/charts/balance-gauge';
import { ChartLegend, type ChartLegendEntry } from '../../ui/charts/chart-legend';
import { ShareDonut } from '../../ui/charts/share-donut';
import { SplitBar, type SplitBarPart } from '../../ui/charts/split-bar';
import { StackedBarChart } from '../../ui/charts/stacked-bar-chart';
import { EmptyState } from '../../ui/molecules/empty-state';
import { InlineNotice } from '../../ui/molecules/inline-notice';
import { type ChipOption, OptionChips } from '../../ui/molecules/option-chips';
import { SectionHeader } from '../../ui/molecules/section-header';
import { Screen } from '../../ui/organisms/screen';
import type { AxisScale, DonutInput, StackBucket } from './chart-geometry';
import type { StatsPeriodKey } from './stats-period';

/**
 * The stats screen, drawn.
 *
 * Presentational throughout: every number arrives already worded, every chart
 * already carries the sentence that stands in for it, and the only thing this
 * file computes is how wide a chart may be — which is a fact about the window,
 * not about the household.
 *
 * That width is taken from `useWindowDimensions()` rather than from `onLayout`,
 * which is the lesson T10 learned the hard way with the sticker preview: a
 * measured width can stay at zero for the whole life of a screen, and a chart
 * of width zero is an empty card with no clue why.
 */

export type StatsState = 'loading' | 'error' | 'ready';

export interface StatsMemberRowModel {
  readonly key: string;
  readonly name: string;
  readonly color: string;
  /** "52% of the load". */
  readonly shareLabel: string;
  /** "6 logged · 1 passed on". */
  readonly detailLabel: string;
  readonly effort: number;
  readonly effortLabel: string;
  /** The whole row as a sentence. */
  readonly readout: string;
  readonly left: boolean;
}

export interface StatsChoreRowModel {
  readonly key: string;
  readonly iconKey: string;
  readonly name: string;
  readonly total: number;
  readonly totalLabel: string;
  readonly parts: readonly SplitBarPart[];
  readonly readout: string;
}

export interface StatsStreakRowModel {
  readonly key: string;
  readonly iconKey: string;
  readonly title: string;
  readonly subtitle: string;
}

export interface StatsViewProps {
  readonly state: StatsState;
  readonly periodOptions: readonly ChipOption<StatsPeriodKey>[];
  readonly period: StatsPeriodKey;
  readonly onPeriod: (period: StatsPeriodKey) => void;

  readonly totals: {
    readonly logs: string;
    readonly points: string;
    readonly activeDays: string;
  };

  readonly balance: {
    readonly score: number | null;
    readonly band: FairnessLabel | null;
    readonly label: string;
    readonly summary: string;
  };

  readonly share: {
    readonly slices: readonly DonutInput[];
    readonly summary: string;
    readonly centerValue: string;
    readonly centerLabel: string;
    readonly members: readonly StatsMemberRowModel[];
  };

  readonly series: {
    readonly buckets: readonly StackBucket[];
    readonly bucketLabels: readonly string[];
    readonly axis: AxisScale;
    readonly axisLabel: string;
    readonly caption: string;
    readonly summary: string;
  };

  readonly legend: readonly ChartLegendEntry[];
  readonly chores: readonly StatsChoreRowModel[];
  readonly streaks: readonly StatsStreakRowModel[];
  readonly colorFor: (key: string) => string;

  /** True when the period genuinely holds nothing at all. */
  readonly empty: boolean;
  readonly refreshing: boolean;
  readonly onRefresh: () => void;
  readonly onRetry: () => void;
}

/** A chart sits inside a card, so its own padding comes off both sides too. */
const CARD_INSET = spacing.lg * 2;
const MIN_CHART_WIDTH = 200;
const MIN_SPLIT_BAR_WIDTH = 60;
const DONUT_SIZE = 132;

export function StatsView({
  state,
  periodOptions,
  period,
  onPeriod,
  totals,
  balance,
  share,
  series,
  legend,
  chores,
  streaks,
  colorFor,
  empty,
  refreshing,
  onRefresh,
  onRetry,
}: StatsViewProps): ReactElement {
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const chartWidth = Math.max(MIN_CHART_WIDTH, contentInnerWidth(width) - CARD_INSET);
  /**
   * A split bar lives in the text column of a row, not in the card: the icon
   * tile beside it and the gap after it are not the bar's to use, and taking
   * them anyway is what pushed the bars under the card's right edge.
   */
  const splitBarWidth = Math.max(MIN_SPLIT_BAR_WIDTH, chartWidth - tileSize.sm - spacing.md);

  return (
    <Screen
      sprig="chamomile"
      testID="screen-stats"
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
        <SectionHeader title={t('stats.title')} caption={t('stats.caption')} />

        {/*
         * Segmented rather than wrapped: four periods that broke 3 + 1 on a
         * narrow phone read as one option having been left behind. Equal
         * columns say what they are — one question, four answers.
         */}
        <OptionChips
          label={t('stats.periodLabel')}
          options={periodOptions}
          selected={period}
          onSelect={onPeriod}
          tone="sage"
          layout="segmented"
          testID="stats-period"
        />

        {state === 'loading' ? <StatsSkeletons /> : null}

        {state === 'error' ? (
          <View style={styles.section}>
            <InlineNotice tone="danger" message={t('stats.loadFailed')} testID="stats-error" />
            <Button label={t('common.retry')} onPress={onRetry} variant="secondary" />
          </View>
        ) : null}

        {state === 'ready' && empty ? (
          <EmptyState
            title={t('stats.emptyTitle')}
            body={t('stats.emptyBody')}
            pose="sitting"
            sprig={null}
            testID="stats-empty"
          />
        ) : null}

        {state === 'ready' && !empty ? (
          <>
            <Card tone="sage" padding="lg" testID="stats-totals">
              <View style={styles.totals}>
                <Text variant="label">{t('stats.totalsTitle')}</Text>
                <Text variant="body">{totals.logs}</Text>
                <Text variant="body">{totals.points}</Text>
                <Text variant="body">{totals.activeDays}</Text>
              </View>
            </Card>

            <View style={styles.section}>
              <SectionHeader title={t('stats.balanceTitle')} caption={t('stats.balanceCaption')} />
              <Card padding="lg" testID="stats-balance">
                <View style={styles.balance}>
                  <BalanceGauge
                    score={balance.score}
                    band={balance.band}
                    label={balance.label}
                    accessibilityLabel={balance.summary}
                    width={chartWidth}
                  />
                  {balance.score === null ? (
                    <Text variant="caption" align="center">
                      {t('stats.balanceUnknownBody')}
                    </Text>
                  ) : null}
                </View>
              </Card>
            </View>

            <View style={styles.section}>
              <SectionHeader title={t('stats.shareTitle')} caption={t('stats.shareCaption')} />
              <Card padding="lg" testID="stats-share">
                <View style={styles.donutRow}>
                  <ShareDonut
                    slices={share.slices}
                    colorFor={colorFor}
                    size={DONUT_SIZE}
                    accessibilityLabel={share.summary}
                  >
                    <Text variant="numeral">{share.centerValue}</Text>
                    <Text variant="caption">{share.centerLabel}</Text>
                  </ShareDonut>
                </View>
                <View style={styles.memberList}>
                  {share.members.map((member) => (
                    <MemberRow key={member.key} member={member} />
                  ))}
                </View>
              </Card>
            </View>

            <View style={styles.section}>
              <SectionHeader title={t('stats.seriesTitle')} caption={series.caption} />
              <Card padding="lg" testID="stats-series">
                <StackedBarChart
                  buckets={series.buckets}
                  colorFor={colorFor}
                  bucketLabels={series.bucketLabels}
                  axis={series.axis}
                  axisLabel={series.axisLabel}
                  accessibilityLabel={series.summary}
                  width={chartWidth}
                  emptyLabel={t('stats.chartEmpty')}
                />
                <View style={styles.legend}>
                  <ChartLegend
                    entries={legend}
                    accessibilityLabel={`${t('stats.legendTitle')}: ${legend
                      .map((entry) => entry.label)
                      .join(', ')}`}
                  />
                </View>
              </Card>
            </View>

            {chores.length > 0 ? (
              <View style={styles.section}>
                <SectionHeader title={t('stats.choresTitle')} caption={t('stats.choresCaption')} />
                <Card padding="lg" testID="stats-chores">
                  <View style={styles.memberList}>
                    {chores.map((chore, index) => (
                      <ChoreRow key={chore.key} chore={chore} index={index} width={splitBarWidth} />
                    ))}
                  </View>
                </Card>
              </View>
            ) : null}

            <View style={styles.section}>
              <SectionHeader title={t('stats.streaksTitle')} caption={t('stats.streaksCaption')} />
              {streaks.length === 0 ? (
                <Text variant="caption" testID="stats-streaks-empty">
                  {t('stats.streaksEmpty')}
                </Text>
              ) : (
                <Card padding="lg" testID="stats-streaks">
                  <View style={styles.memberList}>
                    {streaks.map((streak, index) => (
                      <View
                        key={streak.key}
                        style={styles.row}
                        accessible
                        accessibilityRole="text"
                        accessibilityLabel={`${streak.title}. ${streak.subtitle}`}
                      >
                        <View
                          accessibilityElementsHidden
                          importantForAccessibility="no-hide-descendants"
                        >
                          <IconTile
                            iconKey={streak.iconKey}
                            index={index}
                            size="sm"
                            accessibilityLabel={streak.title}
                          />
                        </View>
                        <View style={styles.rowText}>
                          <Text variant="bodyStrong" numberOfLines={1}>
                            {streak.title}
                          </Text>
                          <Text variant="caption">{streak.subtitle}</Text>
                        </View>
                      </View>
                    ))}
                  </View>
                </Card>
              )}
            </View>
          </>
        ) : null}
      </View>
    </Screen>
  );
}

function MemberRow({ member }: { readonly member: StatsMemberRowModel }): ReactElement {
  return (
    <View
      style={styles.row}
      accessible
      accessibilityRole="text"
      accessibilityLabel={member.readout}
      testID={`stats-member-${member.key}`}
    >
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Avatar name={member.name} color={member.color} size="md" />
      </View>
      <View style={styles.rowText}>
        <Text variant="bodyStrong" numberOfLines={1}>
          {member.name}
        </Text>
        <Text variant="caption">{member.shareLabel}</Text>
        <Text variant="caption" tone={member.left ? 'inkFaint' : 'inkSoft'}>
          {member.detailLabel}
        </Text>
      </View>
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <PointsBadge points={member.effort} size="sm" accessibilityLabel={member.effortLabel} />
      </View>
    </View>
  );
}

function ChoreRow({
  chore,
  index,
  width,
}: {
  readonly chore: StatsChoreRowModel;
  readonly index: number;
  readonly width: number;
}): ReactElement {
  return (
    <View
      style={styles.row}
      accessible
      accessibilityRole="text"
      accessibilityLabel={chore.readout}
      testID={`stats-chore-${chore.key}`}
    >
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <IconTile iconKey={chore.iconKey} index={index} size="sm" accessibilityLabel={chore.name} />
      </View>
      <View style={styles.rowText}>
        <Text variant="bodyStrong" numberOfLines={1}>
          {chore.name}
        </Text>
        <Text variant="caption">{chore.totalLabel}</Text>
        <SplitBar parts={chore.parts} width={width} />
      </View>
    </View>
  );
}

function StatsSkeletons(): ReactElement {
  return (
    <View style={styles.section}>
      <Skeleton height={120} radiusToken="md" />
      <Skeleton height={180} radiusToken="md" />
      <Skeleton height={180} radiusToken="md" />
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
  totals: {
    gap: spacing.xs,
  },
  balance: {
    gap: spacing.sm,
  },
  donutRow: {
    alignItems: 'center',
    paddingBottom: spacing.lg,
  },
  memberList: {
    gap: spacing.lg,
  },
  legend: {
    paddingTop: spacing.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  rowText: {
    flex: 1,
    gap: spacing.xs,
  },
});
