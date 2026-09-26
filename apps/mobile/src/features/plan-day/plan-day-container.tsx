import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { type ReactElement, useCallback, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { translateChoreName } from '../../lib/i18n/chore-name';
import { errorMessageForReason } from '../../lib/i18n/errors';
import { reasonOf, useTRPC } from '../../lib/trpc';
import { useActiveHouseholdId } from '../../state/household-store';
import { useGateReady } from '../session/gate-ready';
import { type PlanDayState, PlanDayView, type PlanGroupModel } from './plan-day-view';
import {
  assigneeOptions,
  choresInToday,
  groupChoresByArea,
  plannableSelection,
  resolveAssignee,
  toggleChore,
} from './plan-selection';

/**
 * "Plan your day": tick chores, pick who they are for, and they show up in
 * Today (`tasks.planDay`).
 *
 * Like Home, every query waits for `useGateReady()` and the active household.
 * The task list is the one query the screen does not wait on: it only adds the
 * "Today" tag, and a checklist without the tags is still the whole checklist.
 *
 * The rules — sections, order, who the plan goes to by default — live in
 * `plan-selection.ts`. What is left here is wiring, and the latch that keeps a
 * second tap on "Plan" from sending the plan twice.
 */
export function PlanDayContainer(): ReactElement {
  const { t } = useTranslation();
  const router = useRouter();
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const ready = useGateReady();
  const householdId = useActiveHouseholdId();

  const enabled = ready && householdId !== null;
  /** As on Home: the empty id only ever reaches the key, never the server. */
  const scope = { householdId: householdId ?? '' };

  const household = useQuery({ ...trpc.households.get.queryOptions(scope), enabled });
  const members = useQuery({ ...trpc.households.members.queryOptions(scope), enabled });
  const chores = useQuery({ ...trpc.chores.list.queryOptions(scope), enabled });
  const tasks = useQuery({ ...trpc.tasks.list.queryOptions(scope), enabled });

  const [selected, setSelected] = useState<readonly string[]>([]);
  /** `null` until the reader picks somebody: the plan is theirs by default. */
  const [chosenAssignee, setChosenAssignee] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  /**
   * A ref, not the `submitting` flag: two taps a frame apart both read the flag
   * React last committed, and the second would plan the same chores again
   * (`schedule/use-pass.ts` explains the same latch).
   */
  const inFlight = useRef(false);
  const [submitting, setSubmitting] = useState(false);

  const plan = useMutation(trpc.tasks.planDay.mutationOptions());

  const selfId = household.data?.memberId ?? null;
  const memberList = useMemo(
    () => (members.data ?? []).map((member) => ({ id: member.id, name: member.name })),
    [members.data],
  );
  const assigneeId = resolveAssignee(chosenAssignee, memberList, selfId);
  const assigneeName = memberList.find((member) => member.id === assigneeId)?.name ?? null;

  const orderedIds = useMemo(
    () => (chores.data ?? []).map((entry) => entry.chore.id),
    [chores.data],
  );
  const toSend = plannableSelection(selected, orderedIds);

  const groups = useMemo((): readonly PlanGroupModel[] => {
    if (chores.data === undefined) return [];
    const chosen = new Set(selected);
    return groupChoresByArea(chores.data, choresInToday(tasks.data)).map((group) => ({
      key: group.area,
      heading: t(`area.${group.area}`),
      tiles: group.chores.map((item) => ({
        id: item.id,
        iconKey: item.iconKey,
        label: translateChoreName(t, item.name),
        selected: chosen.has(item.id),
        inToday: item.inToday,
        tintIndex: item.tintIndex,
      })),
    }));
  }, [chores.data, selected, t, tasks.data]);

  const assignees = useMemo(
    () =>
      assigneeOptions(memberList, selfId).map((option) => ({
        id: option.id,
        label: option.isSelf ? t('planDay.self', { name: option.name }) : option.name,
      })),
    [memberList, selfId, t],
  );

  const refresh = useCallback(async (): Promise<void> => {
    // By path, as `use-pass.ts` does: everything Home reads that a plan moves.
    await Promise.all([
      queryClient.invalidateQueries(trpc.tasks.list.pathFilter()),
      queryClient.invalidateQueries(trpc.chores.list.pathFilter()),
    ]);
  }, [queryClient, trpc.chores.list, trpc.tasks.list]);

  const back = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }, [router]);

  const submit = useCallback(async (): Promise<void> => {
    if (householdId === null || assigneeId === null || toSend.length === 0) return;
    if (inFlight.current) return;
    inFlight.current = true;
    setSubmitting(true);
    setFailure(null);
    try {
      await plan.mutateAsync({ householdId, assigneeId, choreIds: [...toSend] });
      await refresh();
      back();
    } catch (error) {
      // Often the screen being out of date — a chore archived, a member gone —
      // so the lists are re-read and the reason is shown as its own sentence.
      setFailure(errorMessageForReason(t, reasonOf(error)));
      await refresh();
    } finally {
      inFlight.current = false;
      setSubmitting(false);
    }
  }, [assigneeId, back, householdId, plan, refresh, t, toSend]);

  const retry = useCallback(() => {
    void household.refetch();
    void members.refetch();
    void chores.refetch();
    void tasks.refetch();
  }, [chores, household, members, tasks]);

  const loaded =
    household.data !== undefined && members.data !== undefined && chores.data !== undefined;
  const state: PlanDayState = loaded
    ? 'ready'
    : household.isError || members.isError || chores.isError
      ? 'error'
      : 'loading';

  return (
    <PlanDayView
      state={state}
      assignees={assignees}
      assigneeId={assigneeId}
      groups={groups}
      submitLabel={
        toSend.length === 0
          ? t('planDay.submitNone')
          : t('planDay.submit', { count: toSend.length })
      }
      submitHint={
        assigneeName === null ? undefined : t('planDay.submitHint', { name: assigneeName })
      }
      canSubmit={toSend.length > 0 && assigneeId !== null}
      submitting={submitting}
      selectedCount={toSend.length}
      failure={failure}
      onPickAssignee={(memberId) => {
        setFailure(null);
        setChosenAssignee(memberId);
      }}
      onToggle={(choreId) => {
        setFailure(null);
        setSelected((current) => toggleChore(current, choreId, orderedIds));
      }}
      onSubmit={() => void submit()}
      onRetry={retry}
      onBack={back}
      onAddChore={() => router.push('/chore/new')}
    />
  );
}
