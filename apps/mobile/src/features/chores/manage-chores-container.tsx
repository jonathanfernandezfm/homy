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
import { pointsLabel } from '../home/today-labels';
import { useGateReady } from '../session/gate-ready';
import { archivedSummary, dueSummary, recurrenceSummary } from './chore-labels';
import {
  type ArchivedRowModel,
  type ChoreRowModel,
  ManageChoresView,
  type ManageChoresViewProps,
} from './manage-chores-view';

/**
 * "Your chores": the way in to everything this task builds — the editor, one
 * chore's sticker, and the printable sheet.
 *
 * Three queries, all gated on `useGateReady()` (T8 convention), and two
 * mutations that both change what the *other* lists hold: bringing a chore
 * back moves it out of the archive, onto Home, and gives it an open task. So
 * each one invalidates chores, the archive and the task list together rather
 * than patching a cache by hand — the server decides what a restored chore's
 * turn is, and guessing it here is how a screen starts disagreeing with Home.
 */
export function ManageChoresContainer(): ReactElement {
  const { t } = useTranslation();
  const router = useRouter();
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const ready = useGateReady();
  const householdId = useActiveHouseholdId();

  const enabled = ready && householdId !== null;
  /**
   * Never reaches the server: `enabled` is false in exactly the empty case.
   * Memoized because the callbacks below take it as a dependency, and a fresh
   * object on every render would rebuild every one of them.
   */
  const scope = useMemo(() => ({ householdId: householdId ?? '' }), [householdId]);

  const household = useQuery({ ...trpc.households.get.queryOptions(scope), enabled });
  const chores = useQuery({ ...trpc.chores.list.queryOptions(scope), enabled });
  const archived = useQuery({ ...trpc.chores.listArchived.queryOptions(scope), enabled });

  const [failure, setFailure] = useState<string | null>(null);
  /** Which chore is being brought back, so only its own button spins. */
  const [restoring, setRestoring] = useState<string | null>(null);

  const timezone = household.data?.household.timezone ?? null;
  const today = useLocalToday(timezone, chores.dataUpdatedAt);

  /** Stats too: its streaks leave archived chores out, so a restore changes them. */
  const refreshLists = useCallback(async (): Promise<void> => {
    await Promise.all([
      queryClient.invalidateQueries(trpc.chores.list.queryFilter(scope)),
      queryClient.invalidateQueries(trpc.chores.listArchived.queryFilter(scope)),
      queryClient.invalidateQueries(trpc.tasks.list.queryFilter(scope)),
      queryClient.invalidateQueries(trpc.stats.summary.queryFilter(scope)),
    ]);
  }, [
    queryClient,
    scope,
    trpc.chores.list,
    trpc.chores.listArchived,
    trpc.stats.summary,
    trpc.tasks.list,
  ]);

  const unarchive = useMutation(trpc.chores.unarchive.mutationOptions());

  const restore = useCallback(
    async (choreId: string): Promise<void> => {
      if (restoring !== null || householdId === null) return;
      setFailure(null);
      setRestoring(choreId);
      try {
        await unarchive.mutateAsync({ householdId, choreId });
        await refreshLists();
      } catch (error) {
        setFailure(errorMessageForReason(t, reasonOf(error)));
      } finally {
        setRestoring(null);
      }
    },
    [householdId, refreshLists, restoring, t, unarchive],
  );

  const openChore = useCallback(
    (choreId: string) => {
      router.push({ pathname: '/chore/[id]', params: { id: choreId } });
    },
    [router],
  );

  const activeModel = useMemo((): ManageChoresViewProps['active'] => {
    const state = sectionStateOf(chores.isError, chores.data !== undefined);
    const rows: ChoreRowModel[] = (chores.data ?? []).map((entry) => {
      const repeat = recurrenceSummary(t, entry.chore.recurrence);
      const due = today === null ? null : dueSummary(t, entry.openTask?.dueOn ?? null, today);
      return {
        key: entry.chore.id,
        iconKey: entry.chore.iconKey,
        name: translateChoreName(t, entry.chore.name),
        schedule: due === null ? repeat : `${repeat} · ${due}`,
        points: entry.chore.points,
        pointsLabel: pointsLabel(t, entry.chore.points),
        favorite: entry.chore.isFavorite,
        onOpen: () => openChore(entry.chore.id),
      };
    });
    return { state, rows };
  }, [chores.data, chores.isError, openChore, t, today]);

  const archivedModel = useMemo((): ManageChoresViewProps['archived'] => {
    const state = sectionStateOf(archived.isError, archived.data !== undefined);
    const rows: ArchivedRowModel[] = (archived.data ?? []).map((entry) => ({
      key: entry.chore.id,
      iconKey: entry.chore.iconKey,
      name: translateChoreName(t, entry.chore.name),
      retired:
        today === null || timezone === null
          ? t('chores.archivedTitle')
          : archivedSummary(
              t,
              entry.chore.archivedAt === null
                ? null
                : toLocalDate(entry.chore.archivedAt, timezone),
              today,
            ),
      busy: restoring === entry.chore.id,
      onOpen: () => openChore(entry.chore.id),
      onRestore: () => void restore(entry.chore.id),
    }));
    return { state, rows };
  }, [archived.data, archived.isError, openChore, restore, restoring, t, timezone, today]);

  const retry = useCallback(() => {
    void household.refetch();
    void chores.refetch();
    void archived.refetch();
  }, [archived, chores, household]);

  return (
    <ManageChoresView
      active={activeModel}
      archived={archivedModel}
      failure={failure}
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))}
      onNew={() => router.push('/chore/new')}
      onStickers={() => router.push('/stickers')}
      onRetry={retry}
    />
  );
}

/** Data wins over an error: a failed refetch does not replace a list on screen. */
function sectionStateOf(isError: boolean, hasData: boolean): 'loading' | 'error' | 'ready' {
  if (hasData) return 'ready';
  return isError ? 'error' : 'loading';
}
