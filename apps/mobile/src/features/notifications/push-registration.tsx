import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { authClient } from '../../lib/auth-client';
import {
  CAN_RECEIVE_PUSH,
  configurePush,
  consumeInitialNotification,
  obtainPushAddress,
  PUSH_PROMPT_NEEDS_TAP,
  readPushPermission,
  requestPushPermission,
  subscribeToNotificationTaps,
  subscribeToTokenRotation,
} from '../../lib/push';
import type { NotificationPayload } from '../../lib/push-types';
import { readValue } from '../../lib/storage';
import { type ApiClient, useTRPC, useTRPCClient } from '../../lib/trpc';
import { useHouseholdStore } from '../../state/household-store';
import { parseNotificationIntent } from '../onboarding/notification-intent';
import { householdToActivate, resolveNotificationTarget } from './notification-route';
import { canRegisterToken, pushState, shouldAskOnLaunch } from './push-permission';

/**
 * Registering this device for nudges, and answering a tap on one.
 *
 * Mounted once, beside `PendingScanCapture` in `app/_layout.tsx`, because both
 * halves of this outlive any screen: a token has to be registered whether or
 * not anybody is looking at settings, and a notification tapped from a cold
 * start arrives before the first route exists.
 *
 * What it will and will not do:
 *
 * - It **never** asks for the permission unprompted. The system dialog can be
 *   shown once per install, so it is only spent on somebody who already said
 *   yes to the in-app primer (`push-permission.ts`); everybody else asks for it
 *   themselves from the settings screen, where a "not now" is still reversible.
 *   In a browser it never asks at all — only a tap may (`PUSH_PROMPT_NEEDS_TAP`).
 * - It registers whenever the permission is already granted, on every launch and
 *   after every sign-in — `me.registerPushToken` (a phone's Expo token) and
 *   `me.registerWebPush` (a browser's subscription) are idempotent and *move* an
 *   address between accounts (`register-push-token.ts`), which is what makes a
 *   handed-on phone stop receiving the previous owner's household.
 * - It re-registers when the device token rotates.
 * - It treats every payload as hostile input and resolves it through the pure
 *   `resolveNotificationTarget`, so an unknown or malformed one opens Home.
 *
 * The address itself — the Expo token, or the browser's push endpoint (see
 * `PushAddress`) — is held in this module and nowhere else: never in a store,
 * never persisted, never logged. `currentPushToken()` exists for exactly one
 * caller: the sign-out path, which unregisters it before the session dies.
 */

/**
 * The address (Expo token or push endpoint) this device last registered, and
 * who for.
 *
 * Module scope rather than state: sign-out reads it from outside React, and a
 * component that has already unmounted cannot be asked.
 */
let registeredToken: string | null = null;
let registeredForUserId: string | null = null;

/** The token to unregister when somebody signs out, or `null`. */
export function currentPushToken(): string | null {
  return registeredToken;
}

/** Drops the remembered token after it has been unregistered (or given up on). */
export function forgetPushToken(): void {
  registeredToken = null;
  registeredForUserId = null;
}

/**
 * Fetches this device's push address and tells the API about it, unless the
 * same address is already registered for the same person. Which address, and
 * which procedure it goes through, is `lib/push`'s business: an Expo token
 * through `me.registerPushToken` on a phone, a Web Push subscription through
 * `me.registerWebPush` in a browser.
 *
 * Every failure is silent on purpose. A device with no token is a device that
 * does not get nudged, which is a degradation, not a fault worth a banner —
 * and the one thing worse than a missing notification is a red error on Home
 * because Expo's token service was slow.
 */
export async function ensurePushTokenRegistered(client: ApiClient, userId: string): Promise<void> {
  const address = await obtainPushAddress(client);
  if (address === null) return;
  if (registeredToken === address.id && registeredForUserId === userId) return;

  try {
    await address.register();
    registeredToken = address.id;
    registeredForUserId = userId;
  } catch {
    // Left unregistered; the next launch tries again.
  }
}

export function PushRegistration(): null {
  const session = authClient.useSession();
  const userId = session.data?.user.id ?? null;
  const client = useTRPCClient();
  const trpc = useTRPC();
  const router = useRouter();
  const setActiveHousehold = useHouseholdStore((state) => state.setActiveHousehold);

  /**
   * The same cache entry the session gate fills, read rather than fetched: a
   * tap may only switch the app to a household this person is actually in, and
   * this list is the only thing that knows which those are.
   */
  const households = useQuery({ ...trpc.households.list.queryOptions(), enabled: userId !== null });
  /**
   * The ids as one string, for the same reason the gate does it: the array is
   * rebuilt on every render, and an effect keyed on its identity would run on
   * every render too. Ids never contain a comma (`platform/ids.ts`).
   */
  const availableKey =
    households.data === undefined ? null : households.data.map((entry) => entry.id).join(',');

  /**
   * A tap waiting for the household list.
   *
   * A notification that opened the app from cold arrives before anything has
   * been fetched, and routing it then would either land on the wrong household
   * or refuse to switch at all. So it waits — the payload is small, the wait is
   * one round trip, and the alternative is a screen full of somebody else's
   * house.
   */
  const [pendingTap, setPendingTap] = useState<NotificationPayload | null>(null);

  /* --------------------------------------------------------- registration */

  useEffect(() => {
    if (!CAN_RECEIVE_PUSH || userId === null) return;
    let cancelled = false;

    void (async () => {
      await configurePush();
      if (cancelled) return;

      const intent = parseNotificationIntent(await readValue('notificationPrimerSeen'));
      if (cancelled) return;

      let permission = await readPushPermission();
      if (cancelled) return;

      if (
        shouldAskOnLaunch(pushState({ capable: true, permission }), intent, PUSH_PROMPT_NEEDS_TAP)
      ) {
        permission = await requestPushPermission();
        if (cancelled) return;
      }

      if (!canRegisterToken(pushState({ capable: true, permission }))) return;
      await ensurePushTokenRegistered(client, userId);
    })();

    return () => {
      cancelled = true;
    };
  }, [client, userId]);

  useEffect(() => {
    if (!CAN_RECEIVE_PUSH || userId === null) return;
    return subscribeToTokenRotation(() => {
      // A rotation makes whatever was registered stale, so the "already
      // registered" guard has to be allowed to fail.
      registeredToken = null;
      void ensurePushTokenRegistered(client, userId);
    });
  }, [client, userId]);

  /* ------------------------------------------------------------- tapping */

  const receiveTap = useCallback((payload: NotificationPayload) => {
    setPendingTap(payload ?? {});
  }, []);

  useEffect(() => {
    if (!CAN_RECEIVE_PUSH) return;
    const unsubscribe = subscribeToNotificationTaps(receiveTap);
    let cancelled = false;

    // The tap that launched the app, read once and cleared so it is not
    // replayed on the next launch.
    void (async () => {
      const initial = await consumeInitialNotification();
      if (!cancelled && initial !== null && initial !== undefined) receiveTap(initial);
    })();

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [receiveTap]);

  /**
   * Routing the tap, once there is a household list to check it against.
   *
   * A tap arriving while nobody is signed in is dropped: the gate is already
   * sending that person to the sign-in screen, and a queued deep link would
   * open a household screen for whoever signs in next.
   */
  useEffect(() => {
    if (pendingTap === null) return;
    if (userId === null) {
      setPendingTap(null);
      return;
    }
    if (availableKey === null) return;

    const target = resolveNotificationTarget(pendingTap);
    const current = useHouseholdStore.getState().activeHouseholdId;
    const next = householdToActivate(
      target,
      availableKey === '' ? [] : availableKey.split(','),
      current,
    );
    if (next !== current) setActiveHousehold(next);

    setPendingTap(null);
    router.navigate(target.path);
  }, [availableKey, pendingTap, router, setActiveHousehold, userId]);

  return null;
}
