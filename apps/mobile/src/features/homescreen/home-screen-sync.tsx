import { useQuery } from '@tanstack/react-query';
import { type Href, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { authClient } from '../../lib/auth-client';
import {
  CAN_SET_SHORTCUTS,
  publishShortcuts,
  refreshWidget,
  subscribeToShortcuts,
} from '../../lib/home-screen';
import type { ChosenShortcut } from '../../lib/home-screen-types';
import { translateChoreName } from '../../lib/i18n/chore-name';
import { useTRPC } from '../../lib/trpc';
import { useActiveHouseholdId } from '../../state/household-store';
import { pointsLabel } from '../home/today-labels';
import { buildShortcutItems, resolveShortcutPath } from './shortcut-items';
import { buildWidgetSnapshot, type WidgetChoreInput } from './widget-snapshot';
import { writeWidgetSnapshotToStore } from './widget-snapshot-store';

/**
 * Keeping the two surfaces outside the app honest: the Android home-screen
 * widget and the long-press menu on the app icon (spec §6).
 *
 * Mounted once in `app/_layout.tsx`, beside `PushRegistration`, and outside the
 * gate — for the same two reasons. A shortcut chosen from a cold start arrives
 * before any route exists, and the widget's snapshot has to be written whether
 * or not anybody is looking at Home.
 *
 * What it does, and the order it matters in:
 *
 * 1. Writes down what the widget may draw whenever the chore list moves, and
 *    asks Android to redraw. Four chore names and ids, nothing else — see
 *    `widget-snapshot.ts` for why that list is as short as it is.
 * 2. Publishes the shortcut menu from the same four.
 * 3. **Empties both the moment nobody is signed in, or nobody has a household.**
 *    This is the part worth being careful about: a widget is a piece of somebody
 *    else's home screen, and leaving the last household's chores on it after a
 *    sign-out would be showing one person's house to whoever picks the phone up
 *    next.
 * 4. Routes a chosen shortcut through the pure `resolveShortcutPath`, so it can
 *    only ever reach a screen this build owns.
 */
export function HomeScreenSync(): null {
  const { t } = useTranslation();
  const router = useRouter();
  const trpc = useTRPC();
  const session = authClient.useSession();
  const userId = session.data?.user.id ?? null;
  const householdId = useActiveHouseholdId();

  const scope = { householdId: householdId ?? '' };
  const active = userId !== null && householdId !== null;

  const household = useQuery({ ...trpc.households.get.queryOptions(scope), enabled: active });
  const chores = useQuery({ ...trpc.chores.list.queryOptions(scope), enabled: active });

  /**
   * The four to offer, worded in the reader's language here rather than in the
   * widget: the headless task that draws it has no i18n instance and must not
   * start one, so whatever it shows has to arrive already written.
   */
  const snapshot = useMemo(() => {
    const entries: readonly WidgetChoreInput[] =
      !active || chores.data === undefined
        ? []
        : chores.data.map((entry) => ({
            id: entry.chore.id,
            name: translateChoreName(t, entry.chore.name),
            pointsLabel: pointsLabel(t, entry.chore.points),
            isFavorite: entry.chore.isFavorite,
            sortOrder: entry.chore.sortOrder,
          }));

    return buildWidgetSnapshot({
      householdName: active ? (household.data?.household.name ?? null) : null,
      labels: { title: t('app.name'), empty: t('widget.empty') },
      chores: entries,
    });
  }, [active, chores.data, household.data?.household.name, t]);

  /**
   * One effect for both surfaces, keyed on the serialized snapshot rather than
   * on the query objects: the lists are rebuilt on every render, and writing to
   * storage and waking the launcher on each of those would be a small fire.
   *
   * The write itself is not platform-gated, only the drawing and the publishing
   * are. Storage is `AsyncStorage` on both sides, so the browser preview runs
   * the very same snapshot writer a device does — which is the only way this
   * half of the feature can be seen working at all on a machine with no Android
   * SDK — and `home-screen.web.ts` answers honestly that there is nothing to
   * draw it on.
   */
  const fingerprint = JSON.stringify(snapshot);

  // biome-ignore lint/correctness/useExhaustiveDependencies: the fingerprint is the snapshot
  useEffect(() => {
    let cancelled = false;

    void (async () => {
      await writeWidgetSnapshotToStore(snapshot);
      if (cancelled) return;
      await refreshWidget();
      if (cancelled) return;
      // Signed out, or between households: no menu at all rather than a menu of
      // chores that now belong to somebody else.
      await publishShortcuts(
        snapshot.chores.length === 0
          ? []
          : buildShortcutItems({
              scanTitle: t('widget.scanShortcut'),
              scanSubtitle: t('widget.scanShortcutHint'),
              chores: snapshot.chores,
            }),
      );
    })();

    return () => {
      cancelled = true;
    };
  }, [fingerprint, t]);

  /* -------------------------------------------------------- being chosen */

  const receive = useCallback(
    (action: ChosenShortcut) => {
      // The cast is the seam between a typed route table and a string that
      // arrived from the operating system. It is safe because of what produced
      // it: `resolveShortcutPath` is total and can only return `/scan`, `/`, or
      // a `/log/<id>`/`/q/<token>` this build declares — never whatever the bag
      // happened to contain.
      router.navigate(resolveShortcutPath(action) as Href);
    },
    [router],
  );

  useEffect(() => {
    if (!CAN_SET_SHORTCUTS) return;
    return subscribeToShortcuts(receive);
  }, [receive]);

  return null;
}
