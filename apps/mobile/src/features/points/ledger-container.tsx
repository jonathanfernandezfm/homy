import { localTimeOf } from '@homy/domain';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { type ReactElement, useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { translateChoreName } from '../../lib/i18n/chore-name';
import { dayHeadingLabel } from '../../lib/i18n/dates';
import { useLocalToday } from '../../lib/local-today';
import { useTRPC } from '../../lib/trpc';
import { useActiveHouseholdId } from '../../state/household-store';
import { useGateReady } from '../session/gate-ready';
import { ledgerDeltaLabel, ledgerReasonLabel } from './ledger-labels';
import { groupLedgerByDay, ledgerEntries } from './ledger-model';
import {
  type LedgerDayModel,
  type LedgerEntryModel,
  type LedgerState,
  LedgerView,
} from './ledger-view';

/**
 * Where the balance on Home comes from: every point this member has earned and
 * spent in this household, newest first.
 *
 * The ledger is private — `points.ledger` only ever answers with the caller's
 * own entries (spec §4) — which is why this screen shows one balance and one
 * column of movements rather than the household's whole economy. What everybody
 * else has banked belongs on the Household screen (T12).
 *
 * Two queries, both gated on `useGateReady()`, and no mutations at all: nothing
 * on this screen changes anything.
 */
export function LedgerContainer(): ReactElement {
  const { t } = useTranslation();
  const router = useRouter();
  const trpc = useTRPC();
  const ready = useGateReady();
  const householdId = useActiveHouseholdId();

  const enabled = ready && householdId !== null;
  const scope = useMemo(() => ({ householdId: householdId ?? '' }), [householdId]);

  const household = useQuery({ ...trpc.households.get.queryOptions(scope), enabled });
  const balances = useQuery({ ...trpc.points.balances.queryOptions(scope), enabled });
  const ledger = useInfiniteQuery({
    ...trpc.points.ledger.infiniteQueryOptions(scope, {
      getNextPageParam: (page) => page.nextCursor,
    }),
    enabled,
  });

  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = useCallback((): void => {
    setRefreshing(true);
    void (async () => {
      try {
        await Promise.all([household.refetch(), balances.refetch(), ledger.refetch()]);
      } finally {
        setRefreshing(false);
      }
    })();
  }, [balances, household, ledger]);

  const onRetry = useCallback((): void => {
    void household.refetch();
    void balances.refetch();
    void ledger.refetch();
  }, [balances, household, ledger]);

  const memberId = household.data?.memberId ?? null;
  const timezone = household.data?.household.timezone ?? null;
  const today = useLocalToday(timezone, ledger.dataUpdatedAt);

  const balance =
    balances.data === undefined
      ? null
      : (balances.data.find((entry) => entry.memberId === memberId)?.points ?? 0);

  const days = useMemo((): readonly LedgerDayModel[] => {
    if (timezone === null || today === null || ledger.data === undefined) return [];

    const entries = ledgerEntries(ledger.data);
    return groupLedgerByDay(entries, timezone).map((group) => {
      const totals = [
        group.earned > 0 ? t('points.earnedLabel', { count: group.earned }) : null,
        group.spent > 0 ? t('points.spentLabel', { count: group.spent }) : null,
      ].filter((part) => part !== null);

      return {
        key: group.day,
        heading: dayHeadingLabel(t, group.day, today),
        totals: totals.join(' · '),
        entries: group.entries.map((entry): LedgerEntryModel => {
          const choreName =
            entry.choreName === null ? null : translateChoreName(t, entry.choreName);
          return {
            key: entry.id,
            // A pass or an undo whose chore is gone still needs a tile; the
            // sparkle is the registry's neutral one.
            iconKey: entry.choreIconKey ?? 'sparkle',
            title: ledgerReasonLabel(t, entry.reason, choreName),
            time: localTimeOf(entry.createdAt, timezone),
            delta: entry.delta,
            deltaLabel: ledgerDeltaLabel(t, entry.delta),
          };
        }),
      };
    });
  }, [ledger.data, t, timezone, today]);

  const state: LedgerState =
    ledger.data !== undefined && timezone !== null
      ? 'ready'
      : ledger.isError || household.isError
        ? 'error'
        : 'loading';

  return (
    <LedgerView
      state={state}
      balance={balance}
      balanceLabel={t('common.points', { count: balance ?? 0 })}
      days={days}
      hasMore={ledger.hasNextPage}
      loadingMore={ledger.isFetchingNextPage}
      refreshing={refreshing}
      onLoadMore={() => void ledger.fetchNextPage()}
      onRefresh={onRefresh}
      onRetry={onRetry}
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))}
    />
  );
}
