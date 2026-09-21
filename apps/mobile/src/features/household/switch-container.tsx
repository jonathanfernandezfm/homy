import { can } from '@hofy/domain';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { type ReactElement, useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useTRPC } from '../../lib/trpc';
import { useActiveHouseholdId, useHouseholdStore } from '../../state/household-store';
import { useGateReady } from '../session/gate-ready';
import { isDifferentHousehold } from './active-household';
import { type HouseholdChoiceModel, SwitchHouseholdView } from './switch-view';

/**
 * Picking which home the app is looking at, and adding another.
 *
 * Switching is a single write to one store field, and that is the whole of it:
 * every household-scoped query in the app is keyed on `activeHouseholdId`
 * (Home, the feed, the stats, the chores, the points), so moving the pointer
 * moves all of them together. Nothing here refetches anything by hand — doing
 * so would be a second, slower source of truth for the same question.
 *
 * Creating and joining reuse onboarding's own screens rather than copies of
 * them: they already hold the name, the zone, the starter chores and the
 * invite-code rules, and a second pair drifting apart from the first is how a
 * household ends up creatable two different ways. What they do *after*
 * succeeding is the one thing that differs, and they work that out from the
 * notification primer having already been answered
 * (`features/onboarding/after-household.ts`).
 */
export function SwitchHouseholdContainer(): ReactElement {
  const { t } = useTranslation();
  const router = useRouter();
  const trpc = useTRPC();
  const ready = useGateReady();
  const activeId = useActiveHouseholdId();
  const setActiveHousehold = useHouseholdStore((state) => state.setActiveHousehold);

  const households = useQuery({ ...trpc.households.list.queryOptions(), enabled: ready });
  /**
   * The plan lives on the household record, not on its summary, so the
   * entitlement is read from the home currently open. Every household a person
   * is in has a plan of its own; the one they are looking at is the one whose
   * rules they are under right now.
   */
  const current = useQuery({
    ...trpc.households.get.queryOptions({ householdId: activeId ?? '' }),
    enabled: ready && activeId !== null,
  });

  const close = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }, [router]);

  const select = useCallback(
    (householdId: string) => {
      // Tapping the home you are already in closes the sheet and changes
      // nothing: re-setting the same id would notify every subscriber and
      // re-run four queries on Home for no new information.
      if (isDifferentHousehold(householdId, activeId)) setActiveHousehold(householdId);
      close();
    },
    [activeId, close, setActiveHousehold],
  );

  const models = useMemo(
    (): HouseholdChoiceModel[] =>
      (households.data ?? []).map((entry) => ({
        householdId: entry.id,
        name: entry.name,
        subtitle: [
          entry.memberCount <= 1
            ? t('household.memberCountOne')
            : t('household.memberCount', { count: entry.memberCount }),
          entry.role === 'owner' ? t('household.owner') : t('household.member'),
        ].join(' · '),
        isCurrent: entry.id === activeId,
      })),
    [activeId, households.data, t],
  );

  /**
   * `can(plan, 'multipleHouseholds')` is the domain's own table (spec §3.1) and
   * returns true for every plan in the MVP, so this refusal is never seen
   * today. It is wired anyway because the call site is the expensive part of a
   * paywall: when the table changes, only the table changes.
   */
  const plan = current.data?.household.plan ?? null;
  const allowsMore = plan === null || can(plan, 'multipleHouseholds');

  return (
    <SwitchHouseholdView
      state={households.data !== undefined ? 'ready' : households.isError ? 'error' : 'loading'}
      households={models}
      entitlementRefusal={allowsMore ? null : t('household.multipleBlocked')}
      onSelect={select}
      onCreate={() => router.push('/create-household')}
      onJoin={() => router.push('/join')}
      onClose={close}
      onRetry={() => void households.refetch()}
    />
  );
}
