import { toLocalDate } from '@homy/domain';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { type ReactElement, useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { authClient } from '../../lib/auth-client';
import { translateChoreName } from '../../lib/i18n/chore-name';
import { errorMessageForReason } from '../../lib/i18n/errors';
import { useTRPC } from '../../lib/trpc';
import { useActiveHouseholdId } from '../../state/household-store';
import { useLogAttempt } from '../../state/log-attempt-store';
import { hiddenTaskIds, isChoreLogging, projectBalance } from '../logging/log-attempt';
import { useLogger } from '../logging/use-logger';
import { useResumePendingScan } from '../logging/use-resume-pending-scan';
import { buildPassPreview, isPassOffered } from '../schedule/pass-preview';
import { PassSheet } from '../schedule/pass-sheet';
import { usePass } from '../schedule/use-pass';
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

  /* ------------------------------------------------------------------ pass */

  /**
   * Passing a turn on: the confirmation sheet, and what the server said about
   * it. The task id is the whole of the state — everything drawn is derived
   * from the lists that are already on screen, so the sheet cannot show a cost
   * or a receiver that has since changed underneath it.
   */
  const [passTaskId, setPassTaskId] = useState<string | null>(null);
  /** A refusal the *server* authored, which outranks anything predicted here. */
  const [passRefusal, setPassRefusal] = useState<string | null>(null);
  const [notice, setNotice] = useState<HomeViewProps['notice']>(null);
  const { pass, pending: passing } = usePass();

  const taskViewById = useMemo(() => {
    const groups = tasks.data;
    const views =
      groups === undefined ? [] : [...groups.overdue, ...groups.today, ...groups.upcoming];
    return new Map(views.map((view) => [view.task.id, view]));
  }, [tasks.data]);

  const choreById = useMemo(
    () => new Map((chores.data ?? []).map((entry) => [entry.chore.id, entry.chore])),
    [chores.data],
  );

  /** Active members in the order `points.balances` lists them — the same order
   * `tasks.pass` resolves the next person in (`list-tasks.ts`). */
  const activeMembers = useMemo(
    () => (balances.data ?? []).map((entry) => ({ memberId: entry.memberId, name: entry.name })),
    [balances.data],
  );

  const bankedPoints =
    balances.data === undefined
      ? null
      : (balances.data.find((entry) => entry.memberId === memberId)?.points ?? 0);

  const openPass = useCallback((taskId: string) => {
    setNotice(null);
    setPassRefusal(null);
    setPassTaskId(taskId);
  }, []);

  const closePass = useCallback(() => {
    setPassTaskId(null);
    setPassRefusal(null);
  }, []);

  /**
   * What the sheet shows. The preview runs the domain's own `evaluatePass`
   * (`pass-preview.ts`), so the cost, the receiver and any refusal are the same
   * answers `tasks.pass` will give — and when they are not, the server's answer
   * replaces them in place rather than closing the sheet.
   */
  const passModel = useMemo(() => {
    if (passTaskId === null || memberId === null) return null;
    const view = taskViewById.get(passTaskId);
    if (view === undefined) return null;
    const chore = choreById.get(view.chore.id);
    if (chore === undefined) return null;

    const preview = buildPassPreview({
      task: {
        status: view.task.status,
        assigneeId: view.task.assigneeId,
        passedFromId: view.task.passedFromId,
      },
      chore: { points: chore.points, assignment: chore.assignment },
      memberId,
      balance: bankedPoints ?? 0,
      members: activeMembers,
    });

    return {
      taskId: view.task.id,
      choreName: translateChoreName(t, view.chore.name),
      preview,
    };
  }, [activeMembers, bankedPoints, choreById, memberId, passTaskId, t, taskViewById]);

  const confirmPass = useCallback(() => {
    if (passModel === null) return;
    const receiverName = passModel.preview.receiver?.name ?? null;
    void (async () => {
      const answer = await pass(passModel.taskId);
      // `ignored` means the first tap is still travelling; the second must not
      // close the sheet out from under it.
      if (answer.status === 'ignored') return;
      if (answer.status === 'refused') {
        setPassRefusal(errorMessageForReason(t, answer.reason));
        return;
      }
      closePass();
      setNotice({
        tone: 'success',
        message:
          receiverName === null ? t('pass.sheetTitle') : t('pass.passed', { name: receiverName }),
      });
    })();
  }, [closePass, pass, passModel, t]);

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

    /**
     * Whether this card carries "Pass it on".
     *
     * Only the reader's own turn of a chore that takes turns, which is what
     * `isPassOffered` decides. Every *other* refusal — not enough points, the
     * rotation has nobody else, it was already handed on once — keeps its
     * button, because each of those is worth explaining in the sheet rather
     * than hiding.
     */
    const passFor = (taskId: string, choreId: string): TodayCardModel['pass'] => {
      const view = taskViewById.get(taskId);
      const chore = choreById.get(choreId);
      if (view === undefined || chore === undefined) return null;
      const offered = isPassOffered(
        {
          status: view.task.status,
          assigneeId: view.task.assigneeId,
          passedFromId: view.task.passedFromId,
        },
        { points: chore.points, assignment: chore.assignment },
        memberId,
      );
      if (!offered) return null;
      return {
        label: t('pass.action'),
        hint: t('pass.actionHint', { count: view.passCost }),
        onPress: () => openPass(taskId),
      };
    };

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
      pass: passFor(item.taskId, item.choreId),
    });

    return {
      state,
      mine: list.mine.map(toCard),
      others: list.others.map(toCard),
      overdueCount: list.overdueCount,
    };
  }, [
    attempt,
    choreById,
    log,
    memberId,
    openChore,
    openPass,
    t,
    taskViewById,
    tasks.data,
    tasks.isError,
    today,
  ]);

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

  return (
    <HomeView
      greeting={t(greetingKeyAt(new Date()), { name: session.data?.user.name ?? t('app.name') })}
      householdName={household.data?.household.name ?? null}
      balance={projectBalance(bankedPoints, attempt)}
      today={todayModel}
      chores={choresModel}
      notice={notice}
      onRetry={retry}
      onSwitchHousehold={() => router.push('/household/switch')}
      onManageChores={() => router.push('/chores')}
      onOpenPoints={() => router.push('/points')}
      onPlanDay={() => router.push('/plan-day')}
      passSheet={
        passModel === null ? null : (
          <PassSheet
            visible
            choreName={passModel.choreName}
            cost={passModel.preview.cost}
            balanceNow={bankedPoints ?? 0}
            balanceAfter={passModel.preview.balanceAfter}
            receiverName={passModel.preview.receiver?.name ?? null}
            receiverId={passModel.preview.receiver?.memberId ?? null}
            // The server's own refusal wins over the predicted one.
            refusal={
              passRefusal ??
              (passModel.preview.rejection === null
                ? null
                : errorMessageForReason(t, passModel.preview.rejection))
            }
            busy={passing}
            onConfirm={confirmPass}
            onClose={closePass}
            testID="home-pass-sheet"
          />
        )
      }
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
