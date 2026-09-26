import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Clipboard from 'expo-clipboard';
import { useRouter } from 'expo-router';
import { type ReactElement, useCallback, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Share } from 'react-native';
import { CAN_SET_SHORTCUTS, CAN_SHOW_WIDGET } from '../../lib/home-screen';
import { errorMessageForReason } from '../../lib/i18n/errors';
import { reasonOf, useTRPC } from '../../lib/trpc';
import { useActiveHouseholdId, useHouseholdStore } from '../../state/household-store';
import { ConfirmSheet } from '../../ui/organisms/confirm-sheet';
import { formatTimeZone } from '../onboarding/timezone';
import { useGateReady } from '../session/gate-ready';
import { useSignOut } from '../session/sign-out';
import { householdAfterLeaving } from './active-household';
import type { HouseholdSettingsForm, HouseholdSettingsPatch } from './household-settings';
import { HouseholdSettingsSheet } from './household-settings-sheet';
import { HouseholdView, type MemberCardModel } from './household-view';
import { displayInviteCode, inviteClipboardText, inviteShareMessage } from './invite-share';
import { buildMemberRows, heirAfterLeaving } from './member-list';

/**
 * Home base: who lives here, the code that lets somebody else in, what the
 * house is set to, and the two ways out of it.
 *
 * Everything with a rule in it lives next door — which hue a member is drawn in
 * and who may be removed (`member-list.ts`), where the app points after a
 * departure (`active-household.ts`), what the invite text says
 * (`invite-share.ts`), what an owner may save (`household-settings.ts`). What
 * is left here is the wiring and one policy, stated once:
 *
 * **Nothing on this screen is optimistic.** Every mutation it can fire changes
 * who is in a household or which code opens it — removal rotates the invite
 * code in the same transaction (spec §3.2), leaving hands the ownership on, a
 * regenerated code kills the old one immediately. A screen that drew those
 * before the server agreed would be showing somebody a household they are no
 * longer in. Each is latched from the tap to the answer with a ref, for the
 * same reason `tasks.pass` is (T11 convention).
 */

type Dialog =
  | { readonly kind: 'remove'; readonly memberId: string }
  | { readonly kind: 'regenerate' }
  | { readonly kind: 'leave' }
  | { readonly kind: 'signOut' }
  | { readonly kind: 'settings' };

export function HouseholdContainer(): ReactElement {
  const { t } = useTranslation();
  const router = useRouter();
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const ready = useGateReady();
  const householdId = useActiveHouseholdId();
  const setActiveHousehold = useHouseholdStore((state) => state.setActiveHousehold);
  const { signOut, pending: signingOut } = useSignOut();

  const enabled = ready && householdId !== null;
  /** Never reaches the server: `enabled` is false in exactly the case it is used. */
  const scope = { householdId: householdId ?? '' };

  const household = useQuery({ ...trpc.households.get.queryOptions(scope), enabled });
  const members = useQuery({ ...trpc.households.members.queryOptions(scope), enabled });
  const households = useQuery({ ...trpc.households.list.queryOptions(), enabled: ready });

  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [notice, setNotice] = useState<{
    tone: 'success' | 'danger';
    message: string;
  } | null>(null);
  const [refusal, setRefusal] = useState<string | null>(null);
  /** One membership-shaped write at a time, from the tap to the answer. */
  const busy = useRef(false);
  const [working, setWorking] = useState(false);

  const regenerate = useMutation(trpc.households.regenerateInvite.mutationOptions());
  const removeMember = useMutation(trpc.households.removeMember.mutationOptions());
  const leave = useMutation(trpc.households.leave.mutationOptions());
  const update = useMutation(trpc.households.update.mutationOptions());

  const closeDialog = useCallback(() => {
    setDialog(null);
    setRefusal(null);
  }, []);

  /**
   * Runs one write with the latch held, and turns whatever comes back into
   * either a sentence on the screen or a refusal inside the sheet that is still
   * open.
   *
   * A refusal deliberately leaves the sheet up — "you are not in this home any
   * more" belongs beside the question it answers, not on a screen the person
   * was thrown back to. Success closes it.
   */
  const run = useCallback(
    (work: () => Promise<{ message: string }>) => {
      // The latch is a ref, not the mutation's pending flag: the flag drops the
      // moment the server answers, while this is still invalidating queries and
      // navigating, and a second tap in that window runs the whole thing twice.
      if (!ready || busy.current) return;
      busy.current = true;
      setWorking(true);
      setRefusal(null);

      void (async () => {
        try {
          const outcome = await work();
          setDialog(null);
          setRefusal(null);
          setNotice({ tone: 'success', message: outcome.message });
        } catch (error) {
          setRefusal(errorMessageForReason(t, reasonOf(error)));
        } finally {
          busy.current = false;
          setWorking(false);
        }
      })();
    },
    [ready, t],
  );

  /* -------------------------------------------------------------- models */

  const memberRows = useMemo(
    () =>
      buildMemberRows({
        members: members.data ?? [],
        viewerMemberId: household.data?.memberId ?? null,
      }),
    [household.data?.memberId, members.data],
  );

  const memberCards = useMemo(
    (): MemberCardModel[] =>
      memberRows.map((row) => ({
        memberId: row.memberId,
        name: row.name,
        color: row.color,
        roleLabel: [
          row.isOwner ? t('household.owner') : t('household.member'),
          row.isYou ? t('household.you') : null,
        ]
          .filter((part) => part !== null)
          .join(' · '),
        points: row.points,
        pointsLabel: t('household.memberPoints', { count: row.points }),
        isYou: row.isYou,
        selectable: row.removable,
      })),
    [memberRows, t],
  );

  const record = household.data?.household ?? null;
  const isOwner = household.data?.role === 'owner';
  const inviteCode = record === null ? null : displayInviteCode(record.inviteCode);

  const currentSettings = useMemo(
    (): HouseholdSettingsForm => ({
      name: record?.name ?? '',
      timezone: record?.timezone ?? '',
      reminderTime: record?.defaultReminderTime ?? '',
    }),
    [record?.defaultReminderTime, record?.name, record?.timezone],
  );

  /* ------------------------------------------------------------- actions */

  const copyCode = useCallback(() => {
    if (record === null) return;
    void (async () => {
      try {
        await Clipboard.setStringAsync(inviteClipboardText(record.inviteCode));
        setNotice({ tone: 'success', message: t('household.codeCopied') });
      } catch {
        setNotice({ tone: 'danger', message: t('household.copyFailed') });
      }
    })();
  }, [record, t]);

  const shareCode = useCallback(() => {
    if (record === null) return;
    void (async () => {
      try {
        await Share.share({
          message: inviteShareMessage(t, {
            householdName: record.name,
            code: record.inviteCode,
          }),
        });
      } catch {
        // A browser with no `navigator.share`, or a share sheet the person
        // dismissed in a way the platform reports as a failure. Either way the
        // code is one tap away through Copy.
        setNotice({ tone: 'danger', message: t('household.shareFailed') });
      }
    })();
  }, [record, t]);

  const confirmRegenerate = useCallback(() => {
    if (householdId === null) return;
    run(async () => {
      await regenerate.mutateAsync({ householdId });
      await queryClient.invalidateQueries(trpc.households.get.queryFilter({ householdId }));
      return { message: t('household.regenerated') };
    });
  }, [householdId, queryClient, regenerate, run, t, trpc.households.get]);

  const confirmRemove = useCallback(
    (memberId: string, name: string) => {
      if (householdId === null) return;
      run(async () => {
        await removeMember.mutateAsync({ householdId, memberId });
        // The code rotated with the removal, so the household goes too.
        await queryClient.invalidateQueries(trpc.households.get.queryFilter({ householdId }));
        await queryClient.invalidateQueries(trpc.households.members.queryFilter({ householdId }));
        // Stats keeps a removed member's history but marks them as gone.
        await queryClient.invalidateQueries(trpc.stats.summary.queryFilter({ householdId }));
        return { message: t('household.removed', { name }) };
      });
    },
    [
      householdId,
      queryClient,
      removeMember,
      run,
      t,
      trpc.households.get,
      trpc.households.members,
      trpc.stats.summary,
    ],
  );

  const confirmLeave = useCallback(() => {
    if (householdId === null || record === null) return;
    const name = record.name;
    run(async () => {
      await leave.mutateAsync({ householdId });
      /**
       * The pointer moves *before* anything refetches. Between the answer and
       * the new household list there is a window in which this screen and the
       * tabs behind it are still mounted, and every one of their queries is
       * keyed on the active household — which this person has just left, and
       * which the API now answers `not_a_member` for (spec §4).
       */
      const next = householdAfterLeaving(households.data ?? [], householdId, householdId);
      setActiveHousehold(next);
      // Everything cached belongs to a household this person may no longer be
      // in; the list decides where the gate sends them next.
      await queryClient.invalidateQueries();
      if (next !== null) router.replace('/');
      return { message: t('household.left', { household: name }) };
    });
  }, [
    householdId,
    households.data,
    leave,
    queryClient,
    record,
    router,
    run,
    setActiveHousehold,
    t,
  ]);

  const saveSettings = useCallback(
    (patch: HouseholdSettingsPatch) => {
      if (householdId === null) return;
      run(async () => {
        await update.mutateAsync({ householdId, patch });
        await queryClient.invalidateQueries(trpc.households.get.queryFilter({ householdId }));
        await queryClient.invalidateQueries(trpc.households.list.queryFilter());
        return { message: t('household.settingsSaved') };
      });
    },
    [householdId, queryClient, run, t, trpc.households.get, trpc.households.list, update],
  );

  const retry = useCallback(() => {
    void household.refetch();
    void members.refetch();
  }, [household, members]);

  /* -------------------------------------------------------------- sheets */

  const removingMember =
    dialog?.kind === 'remove'
      ? (memberRows.find((row) => row.memberId === dialog.memberId) ?? null)
      : null;
  const heir = heirAfterLeaving(memberRows);
  const alone = memberRows.length <= 1;

  const state = household.data !== undefined ? 'ready' : household.isError ? 'error' : 'loading';

  return (
    <HouseholdView
      state={state}
      householdName={record?.name ?? null}
      isOwner={isOwner}
      members={memberCards}
      inviteCode={inviteCode}
      timezoneLabel={
        record === null
          ? null
          : t('household.timezoneValue', { zone: formatTimeZone(record.timezone) })
      }
      reminderLabel={
        record === null ? null : t('household.reminderValue', { time: record.defaultReminderTime })
      }
      homeScreenBody={t(homeScreenBodyKey())}
      notice={notice}
      regenerating={working && dialog?.kind === 'regenerate'}
      onRetry={retry}
      onSwitchHousehold={() => router.push('/household/switch')}
      onCopyCode={copyCode}
      onShareCode={shareCode}
      onRegenerateCode={() => {
        setNotice(null);
        setDialog({ kind: 'regenerate' });
      }}
      onEditSettings={() => {
        setNotice(null);
        setDialog({ kind: 'settings' });
      }}
      onSelectMember={(memberId) => {
        setNotice(null);
        setDialog({ kind: 'remove', memberId });
      }}
      onOpenChores={() => router.push('/chores')}
      onOpenStickers={() => router.push('/stickers')}
      onOpenNotifications={() => router.push('/settings/notifications')}
      onOpenProfile={() => router.push('/settings/profile')}
      onLeave={() => {
        setNotice(null);
        setDialog({ kind: 'leave' });
      }}
      onSignOut={() => {
        setNotice(null);
        setDialog({ kind: 'signOut' });
      }}
      sheets={
        <>
          {dialog?.kind === 'settings' && record !== null ? (
            <HouseholdSettingsSheet
              visible
              current={currentSettings}
              busy={working}
              refusal={refusal}
              onSubmit={saveSettings}
              onClose={closeDialog}
              testID="household-settings-sheet"
            />
          ) : null}

          {dialog?.kind === 'regenerate' ? (
            <ConfirmSheet
              visible
              title={t('household.regenerateTitle')}
              caption={t('household.inviteCaption')}
              body={t('household.regenerateBody')}
              confirmLabel={t('household.regenerateConfirm')}
              cancelLabel={t('common.cancel')}
              busy={working}
              refusal={refusal}
              onConfirm={confirmRegenerate}
              onClose={closeDialog}
              dismissLabel={t('common.dismissSheet')}
              testID="regenerate-sheet"
            />
          ) : null}

          {removingMember !== null ? (
            <ConfirmSheet
              visible
              title={t('household.removeTitle', { name: removingMember.name })}
              caption={t('household.removeCaption')}
              body={t('household.removeBody')}
              detail={t('household.removeDetail')}
              confirmLabel={t('household.removeConfirm')}
              cancelLabel={t('common.cancel')}
              tone="danger"
              busy={working}
              refusal={refusal}
              onConfirm={() => confirmRemove(removingMember.memberId, removingMember.name)}
              onClose={closeDialog}
              dismissLabel={t('common.dismissSheet')}
              testID="remove-member-sheet"
            />
          ) : null}

          {dialog?.kind === 'leave' ? (
            <ConfirmSheet
              visible
              title={t('household.leaveTitle')}
              body={t('household.leaveBody')}
              detail={
                alone
                  ? t('household.leaveLast')
                  : heir === null
                    ? undefined
                    : t('household.leaveHeir', { name: heir.name })
              }
              confirmLabel={t('household.leaveConfirm')}
              cancelLabel={t('common.cancel')}
              tone="danger"
              busy={working}
              refusal={refusal}
              onConfirm={confirmLeave}
              onClose={closeDialog}
              dismissLabel={t('common.dismissSheet')}
              testID="leave-sheet"
            />
          ) : null}

          {dialog?.kind === 'signOut' ? (
            <ConfirmSheet
              visible
              title={t('household.signOutTitle')}
              body={t('household.signOutBody')}
              confirmLabel={t('household.signOutConfirm')}
              cancelLabel={t('common.cancel')}
              busy={signingOut}
              onConfirm={signOut}
              onClose={closeDialog}
              dismissLabel={t('common.dismissSheet')}
              testID="sign-out-sheet"
            />
          ) : null}
        </>
      }
    />
  );
}

/**
 * Which sentence about the home screen this build can honestly show.
 *
 * Three, because the three platforms really do differ: Android has both the
 * widget and the shortcuts, iOS has the shortcuts only (a WidgetKit widget
 * needs macOS to build and is on the roadmap, spec §6), and a browser has
 * neither.
 */
function homeScreenBodyKey(): 'widget.androidBody' | 'widget.otherBody' | 'widget.webBody' {
  if (CAN_SHOW_WIDGET) return 'widget.androidBody';
  return CAN_SET_SHORTCUTS ? 'widget.otherBody' : 'widget.webBody';
}
