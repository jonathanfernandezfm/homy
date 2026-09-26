import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { type ReactElement, useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking } from 'react-native';
import { authClient } from '../../lib/auth-client';
import { errorMessageForReason } from '../../lib/i18n/errors';
import {
  CAN_OPEN_PUSH_SETTINGS,
  CAN_RECEIVE_PUSH,
  KNOWN_PUSH_AVAILABILITY,
  readPushAvailability,
  readPushPermission,
  requestPushPermission,
} from '../../lib/push';
import type { PushAvailability, PushPermission } from '../../lib/push-types';
import { reasonOf, useTRPC, useTRPCClient } from '../../lib/trpc';
import { useActiveHouseholdId } from '../../state/household-store';
import {
  canRegisterToken,
  type PushState,
  pushAction,
  pushState,
  pushStateFor,
} from '../notifications/push-permission';
import { ensurePushTokenRegistered } from '../notifications/push-registration';
import { useGateReady } from '../session/gate-ready';
import { NotificationSettingsView, type PrefSwitchModel } from './notification-settings-view';
import {
  effectivePref,
  failPref,
  isPrefPending,
  NO_PREF_DRAFTS,
  NOTIFICATION_PREF_KEYS,
  type NotificationPrefKey,
  type PrefDrafts,
  type PrefRequest,
  settlePref,
  tapPref,
} from './pref-drafts';

/**
 * The four nudge switches, and the phone's veto over them.
 *
 * The switches are optimistic — a toggle has to move under the finger — and the
 * coalescing that makes a burst of taps safe lives in `pref-drafts.ts`, kept in
 * a **ref plus a state mirror** with every transition computed from the ref
 * (T11 convention). The ref is what makes two taps in one React batch correct:
 * state read during a render would still hold the first tap's value.
 *
 * Rolling back is not an operation here either. What is drawn is derived — the
 * draft if there is one, otherwise the server's answer — so a refusal simply
 * drops the draft and the switch snaps back to the truth, with one line saying
 * so.
 */

/** Title and explanation for each switch, so the key space stays checkable. */
const PREF_COPY = {
  notifyActivity: { title: 'settings.notifyActivity', body: 'settings.notifyActivityBody' },
  notifyReminders: { title: 'settings.notifyReminders', body: 'settings.notifyRemindersBody' },
  notifyFairness: { title: 'settings.notifyFairness', body: 'settings.notifyFairnessBody' },
  notifyKudos: { title: 'settings.notifyKudos', body: 'settings.notifyKudosBody' },
} as const;

export function NotificationSettingsContainer(): ReactElement {
  const { t } = useTranslation();
  const router = useRouter();
  const trpc = useTRPC();
  const client = useTRPCClient();
  const queryClient = useQueryClient();
  const ready = useGateReady();
  const householdId = useActiveHouseholdId();
  const session = authClient.useSession();
  const userId = session.data?.user.id ?? null;

  const enabled = ready && householdId !== null;
  /** Never reaches the server: `enabled` is false in exactly the case it is used. */
  const scope = { householdId: householdId ?? '' };
  const prefs = useQuery({ ...trpc.notifications.getPrefs.queryOptions(scope), enabled });
  const setPrefs = useMutation(trpc.notifications.setPrefs.mutationOptions());

  /** The drafts, twice: the ref decides, the state draws. */
  const draftsRef = useRef<PrefDrafts>(NO_PREF_DRAFTS);
  const [drafts, setDrafts] = useState<PrefDrafts>(NO_PREF_DRAFTS);
  const [notice, setNotice] = useState<{
    tone: 'success' | 'danger';
    message: string;
  } | null>(null);

  const commit = useCallback((next: PrefDrafts) => {
    draftsRef.current = next;
    setDrafts(next);
  }, []);

  /**
   * One write at a time per switch, drained as a loop rather than a chain of
   * callbacks: `settlePref` hands back at most one follow-up, so the whole of
   * "N taps become at most two writes" is this `while`.
   */
  const send = useCallback(
    (first: PrefRequest) => {
      if (householdId === null) return;
      void (async () => {
        let request: PrefRequest | null = first;
        while (request !== null) {
          const current: PrefRequest = request;
          try {
            const answer = await setPrefs.mutateAsync({
              householdId,
              [current.key]: current.value,
            });
            // The server's own answer becomes the truth the drafts are derived
            // against, which is what lets a settled draft be dropped entirely.
            queryClient.setQueryData(trpc.notifications.getPrefs.queryKey({ householdId }), answer);
            const settled = settlePref(draftsRef.current, current.key);
            commit(settled.drafts);
            request = settled.request;
          } catch (error) {
            commit(failPref(draftsRef.current, current.key));
            setNotice({
              tone: 'danger',
              message: `${t('settings.prefsFailed')} ${errorMessageForReason(t, reasonOf(error))}`,
            });
            request = null;
          }
        }
      })();
    },
    [commit, householdId, queryClient, setPrefs, t, trpc.notifications.getPrefs],
  );

  const toggle = useCallback(
    (key: NotificationPrefKey) => {
      // A guarded screen mounts behind the gate's overlay, so the mutation
      // trigger is gated exactly as the query is (T8 convention).
      if (!ready || householdId === null) return;
      setNotice(null);
      const transition = tapPref(draftsRef.current, key, prefs.data ?? null);
      commit(transition.drafts);
      if (transition.request !== null) send(transition.request);
    },
    [commit, householdId, prefs.data, ready, send],
  );

  /* ----------------------------------------------------- the phone's veto */

  /**
   * Known from the first render on a phone; found out after it in a browser —
   * where the exported HTML was rendered in Node, so the first client render
   * has to agree with it on "still checking".
   */
  const [availability, setAvailability] = useState<PushAvailability | null>(
    KNOWN_PUSH_AVAILABILITY,
  );
  const [permission, setPermission] = useState<PushPermission | null>(null);
  const [asking, setAsking] = useState(false);

  useEffect(() => {
    if (!CAN_RECEIVE_PUSH) return;
    let cancelled = false;
    void (async () => {
      const known = KNOWN_PUSH_AVAILABILITY ?? (await readPushAvailability(client));
      if (cancelled) return;
      setAvailability(known);
      if (known !== 'available') return;
      const current = await readPushPermission();
      if (!cancelled) setPermission(current);
    })();
    return () => {
      cancelled = true;
    };
  }, [client]);

  const state: PushState = pushStateFor(availability, permission);

  const ask = useCallback(() => {
    if (asking) return;
    setAsking(true);
    // Called straight from the tap, with nothing awaited first: a browser only
    // shows its prompt while the tap that asked is still being handled.
    void (async () => {
      const answer = await requestPushPermission();
      setPermission(answer);
      setAsking(false);
      // A permission granted *here* is the one case the launch path cannot
      // cover: it has already run and will not run again until the next
      // sign-in, so this is where that device's token comes from.
      if (userId !== null && canRegisterToken(pushState({ capable: true, permission: answer }))) {
        await ensurePushTokenRegistered(client, userId);
      }
    })();
  }, [asking, client, userId]);

  const openSettings = useCallback(() => {
    // Only reached from `blocked` on a phone: a browser has no page to open
    // (`CAN_OPEN_PUSH_SETTINGS`), so `pushAction` never offers it there.
    void Linking.openSettings();
  }, []);

  const action = pushAction(state, CAN_OPEN_PUSH_SETTINGS);

  function permissionMessage(): string {
    if (state === 'unsupported') {
      if (availability === 'needs_home_screen') return t('settings.permissionHomeScreen');
      if (availability === 'server_disabled') return t('settings.permissionServerOff');
      return t('settings.permissionUnsupported');
    }
    if (state === 'checking') return t('settings.permissionChecking');
    if (state === 'granted') return t('settings.permissionGranted');
    if (state === 'askable') return t('settings.permissionAskable');
    const denied = CAN_OPEN_PUSH_SETTINGS
      ? t('settings.permissionDenied')
      : t('settings.permissionDeniedBrowser');
    return `${t('settings.permissionBlocked')} ${denied}`;
  }

  const switches: PrefSwitchModel[] = NOTIFICATION_PREF_KEYS.map((key) => ({
    key,
    title: t(PREF_COPY[key].title),
    subtitle: t(PREF_COPY[key].body),
    value: effectivePref(drafts, key, prefs.data ?? null),
    disabled: !ready || isPrefPending(drafts, key),
  }));

  return (
    <NotificationSettingsView
      state={prefs.data !== undefined ? 'ready' : prefs.isError ? 'error' : 'loading'}
      switches={switches}
      permissionMessage={permissionMessage()}
      permissionTone={state === 'blocked' ? 'warning' : 'info'}
      permissionAction={
        action === 'ask'
          ? { label: t('settings.permissionAsk'), onPress: ask }
          : action === 'settings'
            ? { label: t('settings.permissionOpenSettings'), onPress: openSettings }
            : null
      }
      permissionBusy={asking}
      showFootnote={availability === 'available'}
      notice={notice}
      onToggle={toggle}
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/household'))}
      onRetry={() => void prefs.refetch()}
    />
  );
}
