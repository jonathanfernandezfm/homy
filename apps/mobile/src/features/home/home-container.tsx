import { toLocalDate } from '@homy/domain';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { type ReactElement, useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { authClient } from '../../lib/auth-client';
import { translateChoreName } from '../../lib/i18n/chore-name';
import { useTRPC } from '../../lib/trpc';
import { useActiveHouseholdId } from '../../state/household-store';
import { useLogAttempt } from '../../state/log-attempt-store';
import { hiddenTaskIds, isChoreLogging, projectBalance } from '../logging/log-attempt';
import { useLogger } from '../logging/use-logger';
import { useResumePendingScan } from '../logging/use-resume-pending-scan';
import { useGateReady } from '../session/gate-ready';
import { greetingKeyAt } from './greeting';
import {
  HomeView,
  type HomeViewProps,
  type QuickLogModel,
  type SectionState,
  type TodayCardModel,
} from './home-view';
import { choreLabel, dueLabel, pointsLabel, turnLabel } from './today-labels';
import { buildTodayList } from './today-tasks';

/**
 * Home: the greeting, what the house owes today, and the grid that logs a chore
 * in one tap.
 *
 * Four queries, and every one of them waits for `useGateReady()` — a guarded
 * screen mounts behind the gate's overlay while the session is still being
 * decided, and a query fired there is a request on behalf of somebody who may be
 * signed out (T8 convention, `features/session/gate-ready.tsx`).
 *
 * Everything with a rule in it is somewhere else: what Today contains and in what
 * order (`today-tasks.ts`), how each line is worded (`today-labels.ts`), what the
 * optimistic picture looks like while a log is in flight (`log-attempt.ts`), and
 * the log itself (`use-logger.ts`). What is left here is the wiring.
 */
export function HomeContainer(): ReactElement {
  const { t } = useTranslation();
  const router = useRouter();
  const trpc = useTRPC();
  const ready = useGateReady();
  const householdId = useActiveHouseholdId();

  // A sticker opened before signing in is resumed from here: this is where the
  // gate sends somebody who has just arrived with a household.
  useResumePendingScan(ready);

  const enabled = ready && householdId !== null;
  /**
   * The queries are keyed on the active household, and are not allowed to run
   * without one. The empty string only ever reaches the *key*, never the server:
   * `enabled` is false in exactly the case it is used.
   */
  const scope = { householdId: householdId ?? '' };

  const household = useQuery({ ...trpc.households.get.queryOptions(scope), enabled });
  const tasks = useQuery({ ...trpc.tasks.list.queryOptions(scope), enabled });
  const chores = useQuery({ ...trpc.chores.list.queryOptions(scope), enabled });
  const balances = useQuery({ ...trpc.points.balances.queryOptions(scope), enabled });

  const session = authClient.useSession();
  const memberId = household.data?.memberId ?? null;
  const attempt = useLogAttempt();
  const { logChore } = useLogger();

  const log = useCallback(
    (target: { choreId: string; choreName: string; points: number; taskId: string | null }) => {
      // The sheet opens on the tap, not on the answer — but only if the tap was
      // taken. A second one while the first is in flight is swallowed, and
      // pushing a second sheet for it would stack two moments for one log.
      if (!logChore(target)) return;
      router.push('/log-success');
    },
    [logChore, router],
  );

  const openChore = useCallback(
    (choreId: string) => {
      router.push({ pathname: '/chore/[id]', params: { id: choreId } });
    },
    [router],
  );

  const retry = useCallback(() => {
    void household.refetch();
    void tasks.refetch();
    void chores.refetch();
    void balances.refetch();
  }, [balances, chores, household, tasks]);

  const timezone = household.data?.household.timezone ?? null;
  /**
   * Today, in the household's timezone — which is what `dueOn` is measured in, so
   * a household in Madrid does not see a task go overdue because the reader is in
   * Mexico. Recomputed when the task list is, which is also what makes it correct
   * after midnight: the list refetches, and the day moves with it.
   */
  // biome-ignore lint/correctness/useExhaustiveDependencies: a refetch re-asks the day
  const today = useMemo(
    () => (timezone === null ? null : toLocalDate(new Date(), timezone)),
    [timezone, tasks.dataUpdatedAt],
  );

  const todayModel = useMemo((): HomeViewProps['today'] => {
    const state = sectionStateOf(tasks.isError, tasks.data !== undefined && today !== null);
    if (tasks.data === undefined || today === null) {
      return { state, mine: [], others: [], overdueCount: 0 };
    }

    const list = buildTodayList({
      groups: tasks.data,
      memberId,
      today,
      hiddenTaskIds: hiddenTaskIds(attempt),
    });

    const toCard = (item: (typeof list.mine)[number]): TodayCardModel => ({
      key: item.taskId,
      iconKey: item.iconKey,
      name: choreLabel(t, item),
      points: item.points,
      pointsLabel: pointsLabel(t, item.points),
      dueLabel: dueLabel(t, item),
      overdue: item.due === 'overdue',
      whoLabel: turnLabel(t, item),
      busy: isChoreLogging(attempt, item.choreId),
      onLog: () =>
        log({
          choreId: item.choreId,
          choreName: item.choreName,
          points: item.points,
          taskId: item.taskId,
        }),
      onOpen: () => openChore(item.choreId),
    });

    return {
      state,
      mine: list.mine.map(toCard),
      others: list.others.map(toCard),
      overdueCount: list.overdueCount,
    };
  }, [attempt, log, memberId, openChore, t, tasks.data, tasks.isError, today]);

  const choresModel = useMemo((): HomeViewProps['chores'] => {
    const state = sectionStateOf(chores.isError, chores.data !== undefined);
    const tiles: QuickLogModel[] = (chores.data ?? []).map((entry) => ({
      key: entry.chore.id,
      iconKey: entry.chore.iconKey,
      label: translateChoreName(t, entry.chore.name),
      points: entry.chore.points,
      pointsLabel: pointsLabel(t, entry.chore.points),
      busy: isChoreLogging(attempt, entry.chore.id),
      onLog: () =>
        log({
          choreId: entry.chore.id,
          choreName: entry.chore.name,
          points: entry.chore.points,
          taskId: entry.openTask?.id ?? null,
        }),
      onOpen: () => openChore(entry.chore.id),
    }));
    return { state, tiles };
  }, [attempt, chores.data, chores.isError, log, openChore, t]);

  const bankedPoints =
    balances.data === undefined
      ? null
      : (balances.data.find((entry) => entry.memberId === memberId)?.points ?? 0);

  return (
    <HomeView
      greeting={t(greetingKeyAt(new Date()), { name: session.data?.user.name ?? t('app.name') })}
      householdName={household.data?.household.name ?? null}
      balance={projectBalance(bankedPoints, attempt)}
      today={todayModel}
      chores={choresModel}
      onRetry={retry}
      onManageChores={() => router.push('/chores')}
    />
  );
}

/**
 * A section has data, or it failed, or it is still coming. Data wins over an
 * error: a failed *refetch* over a list already on screen is not worth replacing
 * the list with an apology.
 */
function sectionStateOf(isError: boolean, hasData: boolean): SectionState {
  if (hasData) return 'ready';
  return isError ? 'error' : 'loading';
}
