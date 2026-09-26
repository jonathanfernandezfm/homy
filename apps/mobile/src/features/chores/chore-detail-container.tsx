import { toLocalDate } from '@homy/domain';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { type ReactElement, useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { translateChoreName } from '../../lib/i18n/chore-name';
import { errorMessageForReason } from '../../lib/i18n/errors';
import { useLocalToday } from '../../lib/local-today';
import { reasonOf, useTRPC } from '../../lib/trpc';
import { useActiveHouseholdId } from '../../state/household-store';
import { useGateReady } from '../session/gate-ready';
import { type ChoreDetailModel, ChoreDetailView, type ChoreFactRow } from './chore-detail-view';
import {
  archivedSummary,
  areaLabel,
  assignmentSummary,
  dueSummary,
  lastDoneSummary,
  recurrenceSummary,
  reminderSummary,
} from './chore-labels';

export interface ChoreDetailContainerProps {
  readonly choreId: string;
}

/**
 * One chore, and the three mutations that can change it: favourite, retire,
 * bring back.
 *
 * All three invalidate the same three lists — chores, the archive and the task
 * list — because each one moves the chore between them. Retiring also deletes
 * its open task on the server (spec §3.1), and bringing it back materializes a
 * fresh one; neither outcome is guessed here.
 */
export function ChoreDetailContainer({ choreId }: ChoreDetailContainerProps): ReactElement {
  const { t } = useTranslation();
  const router = useRouter();
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const ready = useGateReady();
  const householdId = useActiveHouseholdId();

  const enabled = ready && householdId !== null;
  /** Memoized: the callbacks below depend on them, directly and through each other. */
  const scope = useMemo(() => ({ householdId: householdId ?? '' }), [householdId]);
  const ref = useMemo(() => ({ ...scope, choreId }), [choreId, scope]);

  const chore = useQuery({ ...trpc.chores.get.queryOptions(ref), enabled });
  const household = useQuery({ ...trpc.households.get.queryOptions(scope), enabled });
  const members = useQuery({ ...trpc.households.members.queryOptions(scope), enabled });

  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const timezone = household.data?.household.timezone ?? null;
  const today = useLocalToday(timezone, chore.dataUpdatedAt);

  const nameOf = useCallback(
    (memberId: string): string | null =>
      members.data?.find((member) => member.id === memberId)?.name ?? null,
    [members.data],
  );

  /** Stats too: its streaks leave archived chores out, so (un)archiving changes them. */
  const refresh = useCallback(async (): Promise<void> => {
    await Promise.all([
      queryClient.invalidateQueries(trpc.chores.get.queryFilter(ref)),
      queryClient.invalidateQueries(trpc.chores.list.queryFilter(scope)),
      queryClient.invalidateQueries(trpc.chores.listArchived.queryFilter(scope)),
      queryClient.invalidateQueries(trpc.tasks.list.queryFilter(scope)),
      queryClient.invalidateQueries(trpc.stats.summary.queryFilter(scope)),
    ]);
  }, [
    queryClient,
    ref,
    scope,
    trpc.chores.get,
    trpc.chores.list,
    trpc.chores.listArchived,
    trpc.stats.summary,
    trpc.tasks.list,
  ]);

  const setFavorite = useMutation(trpc.chores.setFavorite.mutationOptions());
  const archive = useMutation(trpc.chores.archive.mutationOptions());
  const unarchive = useMutation(trpc.chores.unarchive.mutationOptions());

  /**
   * One guard for all three. They all end in the same refresh, and a second tap
   * during it would ask the server to retire a chore that is already being
   * brought back.
   */
  const run = useCallback(
    async (action: () => Promise<unknown>): Promise<void> => {
      if (busy || householdId === null) return;
      setFailure(null);
      setBusy(true);
      try {
        await action();
        await refresh();
      } catch (error) {
        setFailure(errorMessageForReason(t, reasonOf(error)));
      } finally {
        setBusy(false);
      }
    },
    [busy, householdId, refresh, t],
  );

  const model = useMemo((): ChoreDetailModel | null => {
    const view = chore.data;
    if (view === undefined) return null;

    const schedule: ChoreFactRow[] = [
      {
        key: 'repeat',
        label: t('chores.repeat'),
        value: recurrenceSummary(t, view.chore.recurrence),
      },
      {
        key: 'assignment',
        label: t('chores.assignment'),
        value: assignmentSummary(t, view.chore.assignment, nameOf),
      },
      {
        key: 'reminder',
        label: t('chores.reminder'),
        value: reminderSummary(t, view.chore.reminderTime),
      },
    ];

    if (today !== null && !view.chore.archivedAt) {
      schedule.push({
        key: 'due',
        label: t('chores.nextUp'),
        value: dueSummary(t, view.openTask?.dueOn ?? null, today),
      });
    }

    const history: ChoreFactRow[] = [
      {
        key: 'lastDone',
        label: t('chores.lastDoneLabel'),
        value:
          today === null || timezone === null
            ? t('chores.lastDoneNever')
            : lastDoneSummary(
                t,
                view.lastLog === null ? null : toLocalDate(view.lastLog.doneAt, timezone),
                today,
              ),
      },
    ];

    if (view.chore.archivedAt !== null) {
      history.push({
        key: 'archived',
        label: t('chores.archivedTitle'),
        value:
          today === null || timezone === null
            ? t('chores.archivedTitle')
            : archivedSummary(t, toLocalDate(view.chore.archivedAt, timezone), today),
      });
    }

    return {
      iconKey: view.chore.iconKey,
      name: translateChoreName(t, view.chore.name),
      areaLabel: areaLabel(t, view.chore.area),
      points: view.chore.points,
      pointsLabel: t('chores.points', { count: view.chore.points }),
      schedule,
      history,
      favorite: view.chore.isFavorite,
      archived: view.chore.archivedAt !== null,
    };
  }, [chore.data, nameOf, t, timezone, today]);

  const state = chore.data !== undefined ? 'ready' : chore.isError ? 'error' : 'loading';

  return (
    <ChoreDetailView
      state={state}
      chore={model}
      failure={failure}
      busy={busy}
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/chores'))}
      onEdit={() => router.push({ pathname: '/chore/[id]/edit', params: { id: choreId } })}
      onSticker={() => router.push({ pathname: '/chore/[id]/qr', params: { id: choreId } })}
      onToggleFavorite={(isFavorite) =>
        void run(() => setFavorite.mutateAsync({ ...ref, isFavorite }))
      }
      onArchive={() => void run(() => archive.mutateAsync(ref))}
      onUnarchive={() => void run(() => unarchive.mutateAsync(ref))}
      onRetry={() => {
        void chore.refetch();
        void members.refetch();
      }}
    />
  );
}
