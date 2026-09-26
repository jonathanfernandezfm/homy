import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { type ReactElement, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { translateChoreName } from '../../lib/i18n/chore-name';
import { errorMessageForReason } from '../../lib/i18n/errors';
import { reasonOf, useTRPC } from '../../lib/trpc';
import { useActiveHouseholdId } from '../../state/household-store';
import { createSubmitLatch } from '../onboarding/submit-latch';
import { useGateReady } from '../session/gate-ready';
import {
  ChoreEditorView,
  type ChoreEditorViewProps,
  type EditorMemberModel,
} from './chore-editor-view';
import {
  type ChoreForm,
  choreFormOf,
  choreFormProblems,
  emptyChoreForm,
  hasChoreFormProblem,
  toChoreInput,
  withActiveMembers,
} from './chore-form';

export interface ChoreEditorContainerProps {
  /** `null` for a new chore; an id opens that chore for editing. */
  readonly choreId: string | null;
}

/**
 * The editor, for both `/chore/new` and `/chore/[id]/edit`.
 *
 * One container because the two screens differ in exactly two places — where
 * the form starts and which procedure it calls — and a second copy of a form
 * this size is a second copy of every rule in it.
 *
 * The submit is held by a `createSubmitLatch()` (T8 convention): the mutation's
 * own `isPending` drops the moment the server answers, while this screen is
 * still awaiting the refetch that Home and the manage list read, and a second
 * tap in that window creates a second chore.
 */
export function ChoreEditorContainer({ choreId }: ChoreEditorContainerProps): ReactElement {
  const { t } = useTranslation();
  const router = useRouter();
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const ready = useGateReady();
  const householdId = useActiveHouseholdId();

  const mode: ChoreEditorViewProps['mode'] = choreId === null ? 'create' : 'edit';
  const enabled = ready && householdId !== null;
  /** Memoized: `submit` takes it as a dependency and is rebuilt on every keystroke otherwise. */
  const scope = useMemo(() => ({ householdId: householdId ?? '' }), [householdId]);

  const existing = useQuery({
    ...trpc.chores.get.queryOptions({ ...scope, choreId: choreId ?? '' }),
    enabled: enabled && choreId !== null,
  });
  const members = useQuery({ ...trpc.households.members.queryOptions(scope), enabled });

  const [form, setForm] = useState<ChoreForm>(emptyChoreForm);
  const [failure, setFailure] = useState<string | null>(null);
  const [showProblems, setShowProblems] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const latch = useRef(createSubmitLatch()).current;

  /**
   * The chore, once. Re-seeding on every refetch would take the form away from
   * somebody in the middle of filling it in — a background refresh while the
   * name field has half a word in it must not put the old name back.
   */
  const seeded = useRef(false);
  useEffect(() => {
    if (seeded.current || existing.data === undefined) return;
    seeded.current = true;
    setForm(choreFormOf(existing.data.chore, translateChoreName(t, existing.data.chore.name)));
  }, [existing.data, t]);

  const memberModels = useMemo(
    (): readonly EditorMemberModel[] =>
      (members.data ?? []).map((member) => ({ id: member.id, name: member.name })),
    [members.data],
  );

  /**
   * Somebody can leave the household while this screen is open, and the API
   * refuses an assignment that names them (`invalid_assignment`) — a failure
   * the reader cannot act on, because the person is no longer a chip to untick.
   */
  useEffect(() => {
    if (members.data === undefined) return;
    setForm((current) =>
      withActiveMembers(
        current,
        members.data.map((member) => member.id),
      ),
    );
  }, [members.data]);

  const patch = useCallback((values: Partial<ChoreForm>) => {
    setForm((current) => ({ ...current, ...values }));
  }, []);

  /** The toggles go through here, so each tap sees the list the last one left. */
  const applyUpdate = useCallback((next: (current: ChoreForm) => ChoreForm) => {
    setForm(next);
  }, []);

  const problems = useMemo(() => choreFormProblems(form), [form]);

  const create = useMutation(trpc.chores.create.mutationOptions());
  const update = useMutation(trpc.chores.update.mutationOptions());

  const submit = useCallback(async (): Promise<void> => {
    if (householdId === null) return;
    if (hasChoreFormProblem(problems)) {
      setShowProblems(true);
      return;
    }
    if (!latch.begin()) return;

    setFailure(null);
    setSubmitting(true);
    const input = toChoreInput(form);

    try {
      const saved =
        choreId === null
          ? await create.mutateAsync({ householdId, ...input })
          : await update.mutateAsync({ householdId, choreId, ...input });

      // Home and the manage list both read these. Awaiting the refetch before
      // leaving is what keeps the new chore from arriving a second after the
      // screen it should already be on. Stats labels past logs with the
      // chore's current name and icon, so an edit reaches it too.
      await Promise.all([
        queryClient.invalidateQueries(trpc.chores.list.queryFilter(scope)),
        queryClient.invalidateQueries(trpc.chores.listArchived.queryFilter(scope)),
        queryClient.invalidateQueries(trpc.tasks.list.queryFilter(scope)),
        queryClient.invalidateQueries(
          trpc.chores.get.queryFilter({ ...scope, choreId: saved.chore.id }),
        ),
        queryClient.invalidateQueries(trpc.stats.summary.queryFilter(scope)),
      ]);

      router.replace({ pathname: '/chore/[id]', params: { id: saved.chore.id } });
    } catch (error) {
      setFailure(errorMessageForReason(t, reasonOf(error)));
      setSubmitting(false);
      latch.release();
    }
  }, [
    choreId,
    create,
    form,
    householdId,
    latch,
    problems,
    queryClient,
    router,
    scope,
    t,
    trpc.chores.get,
    trpc.chores.list,
    trpc.chores.listArchived,
    trpc.stats.summary,
    trpc.tasks.list,
    update,
  ]);

  const cancel = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace('/chores');
  }, [router]);

  return (
    <ChoreEditorView
      mode={mode}
      form={form}
      problems={problems}
      showProblems={showProblems}
      members={memberModels}
      membersLoading={members.data === undefined}
      failure={failure}
      submitting={submitting}
      onPatch={patch}
      onUpdate={applyUpdate}
      onSubmit={() => void submit()}
      onCancel={cancel}
    />
  );
}
