import { type LocalDate, parseLocalDate } from '@hofy/domain';
import { useQuery } from '@tanstack/react-query';
import { type ReactElement, useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { translateChoreName } from '../../lib/i18n/chore-name';
import { shortDateLabel } from '../../lib/i18n/dates';
import { useLocalToday } from '../../lib/local-today';
import { useTRPC } from '../../lib/trpc';
import { useActiveHouseholdId } from '../../state/household-store';
import type { ChartLegendEntry } from '../../ui/charts/chart-legend';
import type { ChipOption } from '../../ui/molecules/option-chips';
import { pointsLabel } from '../home/today-labels';
import { useGateReady } from '../session/gate-ready';
import { assignChartColors, chartColorFor } from './chart-colors';
import { axisScale } from './chart-geometry';
import {
  axisMaxLabel,
  balanceLabel,
  balanceSummary,
  choreSummary,
  seriesSummary,
  shareSummary,
} from './stats-labels';
import {
  choreSplit,
  orderedMembers,
  seriesMaxTotal,
  seriesPeak,
  seriesStacks,
  shareInputs,
  shareOf,
  sharePercent,
  streakRows,
} from './stats-model';
import {
  DEFAULT_STATS_PERIOD,
  periodLabelKey,
  periodRange,
  STATS_PERIODS,
  type StatsPeriodKey,
} from './stats-period';
import {
  type StatsChoreRowModel,
  type StatsMemberRowModel,
  type StatsState,
  type StatsStreakRowModel,
  StatsView,
} from './stats-view';

/**
 * "How it is going": the household's load, drawn four ways.
 *
 * Two queries, both gated on `useGateReady()` (T8 convention). The period is the
 * only piece of state the screen owns, and it is turned into `from`/`to` local
 * dates in the *household's* zone before it is sent — `stats.summary` buckets by
 * that calendar (spec §4), so asking it with the reader's own dates would shift
 * every column by a day for somebody travelling.
 *
 * Everything with a rule in it is elsewhere: the arithmetic is the API's, the
 * pivoting is `stats-model.ts`, the geometry is `chart-geometry.ts`, the
 * sentences are `stats-labels.ts`. What is left here is the wiring, and one
 * decision worth naming — the colours. `chart-colors.ts` explains why they are
 * assigned per screen rather than read from `user.avatarColor`.
 */
export function StatsContainer(): ReactElement {
  const { t } = useTranslation();
  const trpc = useTRPC();
  const ready = useGateReady();
  const householdId = useActiveHouseholdId();

  const [period, setPeriod] = useState<StatsPeriodKey>(DEFAULT_STATS_PERIOD);
  const [refreshing, setRefreshing] = useState(false);

  const enabled = ready && householdId !== null;
  const scope = useMemo(() => ({ householdId: householdId ?? '' }), [householdId]);

  const household = useQuery({ ...trpc.households.get.queryOptions(scope), enabled });
  const timezone = household.data?.household.timezone ?? null;
  const today = useLocalToday(timezone, household.dataUpdatedAt);

  const range = useMemo(
    () => (today === null ? null : periodRange(period, today)),
    [period, today],
  );

  const summary = useQuery({
    ...trpc.stats.summary.queryOptions({
      householdId: householdId ?? '',
      // Never sent: the query is disabled until the household's day is known.
      from: range?.from ?? '',
      to: range?.to ?? '',
    }),
    enabled: enabled && range !== null,
  });

  const onRefresh = useCallback((): void => {
    setRefreshing(true);
    void (async () => {
      try {
        await Promise.all([household.refetch(), summary.refetch()]);
      } finally {
        setRefreshing(false);
      }
    })();
  }, [household, summary]);

  const onRetry = useCallback((): void => {
    void household.refetch();
    void summary.refetch();
  }, [household, summary]);

  const periodOptions = useMemo(
    (): readonly ChipOption<StatsPeriodKey>[] =>
      STATS_PERIODS.map((key) => ({ value: key, label: t(periodLabelKey(key)) })),
    [t],
  );

  const model = useMemo(() => {
    const data = summary.data;
    if (data === undefined) return null;

    const members = orderedMembers(data.members);
    const colors = assignChartColors(members.map((member) => member.memberId));
    const colorFor = (key: string): string => chartColorFor(colors, key);

    const buckets = seriesStacks(data.series, members);
    const axis = axisScale(seriesMaxTotal(data.series));
    const peak = seriesPeak(data.series);

    const memberRows: readonly StatsMemberRowModel[] = members.map((member) => {
      const percent = sharePercent(shareOf(data.fairness.shares, member.memberId));
      const shareLabel = member.active
        ? t('stats.memberShare', { percent })
        : t('stats.memberLeft');
      const detailParts: string[] = [t('stats.memberLogs', { count: member.logCount })];
      if (member.passCredits.count > 0) {
        detailParts.push(t('stats.memberPasses', { count: member.passCredits.count }));
      }
      const detail = detailParts.join(' · ');
      const effortLabel = t('stats.memberEffort', { count: member.effort });
      return {
        key: member.memberId,
        name: member.name,
        color: colorFor(member.memberId),
        shareLabel,
        detailLabel: detail,
        effort: member.effort,
        effortLabel,
        readout: `${member.name}. ${shareLabel}. ${detail}. ${effortLabel}`,
        left: !member.active,
      };
    });

    const choreRows: readonly StatsChoreRowModel[] = data.byChore.map((chore) => {
      const name = translateChoreName(t, chore.name);
      const parts = choreSplit(chore, members);
      return {
        key: chore.choreId,
        iconKey: chore.iconKey,
        name,
        total: chore.total,
        totalLabel: t('stats.totalLogs', { count: chore.total }),
        parts: parts.map((part) => ({
          key: part.memberId,
          value: part.count,
          color: colorFor(part.memberId),
        })),
        readout: choreSummary(
          t,
          name,
          parts
            .filter((part) => part.count > 0)
            .map((part) => ({
              name:
                members.find((member) => member.memberId === part.memberId)?.name ?? part.memberId,
              count: part.count,
            })),
        ),
      };
    });

    const streaks: readonly StatsStreakRowModel[] = streakRows(
      data.streaks,
      data.byChore,
      members,
    ).map((streak) => ({
      key: `${streak.choreId}-${streak.memberId}`,
      iconKey: streak.choreIconKey ?? 'sparkle',
      title:
        streak.choreName === null
          ? t('stats.streaksTitle')
          : translateChoreName(t, streak.choreName),
      subtitle:
        `${streak.memberName ?? ''} · ${t('stats.streakEntry', { count: streak.length })}`.trim(),
    }));

    const legend: readonly ChartLegendEntry[] = members
      .filter((member) => member.active || member.logCount > 0)
      .map((member) => ({
        key: member.memberId,
        label: member.name,
        color: colorFor(member.memberId),
      }));

    const from = parseLocalDate(data.period.from);
    const to = parseLocalDate(data.period.to);

    return {
      colorFor,
      empty: data.totals.logCount === 0 && data.members.every((member) => member.effort === 0),
      totals: {
        logs: t('stats.totalLogs', { count: data.totals.logCount }),
        points: t('stats.totalPoints', { count: data.totals.points }),
        activeDays: t('stats.activeDays', { count: data.totals.activeDays }),
      },
      balance: {
        score: data.fairness.balanceScore,
        band: data.fairness.label,
        label: balanceLabel(t, data.fairness.label),
        summary: balanceSummary(t, data.fairness.balanceScore, data.fairness.label),
      },
      share: {
        slices: shareInputs(members),
        summary: shareSummary(
          t,
          memberRows
            .filter((row) => !row.left)
            .map((row) => ({
              name: row.name,
              percent: sharePercent(shareOf(data.fairness.shares, row.key)),
            })),
        ),
        centerValue: String(data.totals.logCount),
        centerLabel: pointsLabel(t, data.totals.points),
        members: memberRows,
      },
      series: {
        buckets,
        bucketLabels: data.series.map((bucket) =>
          shortDateLabel(t, bucket.bucketStart as LocalDate),
        ),
        axis,
        axisLabel: axisMaxLabel(t, axis.max, data.period.bucket),
        caption:
          data.period.bucket === 'day'
            ? t('stats.seriesCaptionDays')
            : t('stats.seriesCaptionWeeks'),
        summary: seriesSummary(t, { total: data.totals.logCount, from, to, peak }),
      },
      legend,
      chores: choreRows,
      streaks,
    };
  }, [summary.data, t]);

  const state: StatsState =
    model !== null ? 'ready' : summary.isError || household.isError ? 'error' : 'loading';

  return (
    <StatsView
      state={state}
      periodOptions={periodOptions}
      period={period}
      onPeriod={setPeriod}
      totals={model?.totals ?? EMPTY_TOTALS}
      balance={model?.balance ?? EMPTY_BALANCE}
      share={model?.share ?? EMPTY_SHARE}
      series={model?.series ?? EMPTY_SERIES}
      legend={model?.legend ?? []}
      chores={model?.chores ?? []}
      streaks={model?.streaks ?? []}
      colorFor={model?.colorFor ?? (() => '#6E8740')}
      empty={model?.empty ?? false}
      refreshing={refreshing}
      onRefresh={onRefresh}
      onRetry={onRetry}
    />
  );
}

/**
 * What the view is handed while there is nothing to draw. It renders none of it
 * — `state` decides that — but the props are not optional, because a chart with
 * half its inputs missing is a chart that draws something wrong rather than
 * nothing at all.
 */
const EMPTY_TOTALS = { logs: '', points: '', activeDays: '' } as const;
const EMPTY_BALANCE = { score: null, band: null, label: '', summary: '' } as const;
const EMPTY_SHARE = {
  slices: [],
  summary: '',
  centerValue: '',
  centerLabel: '',
  members: [],
} as const;
const EMPTY_SERIES = {
  buckets: [],
  bucketLabels: [],
  axis: { max: 1, ticks: [0, 1] },
  axisLabel: '',
  caption: '',
  summary: '',
} as const;
