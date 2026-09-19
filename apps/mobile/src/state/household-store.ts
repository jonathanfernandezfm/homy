import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { zustandStorage } from '../lib/storage';

/**
 * Session-local UI state only (spec §2, "Mobile state"): which household the
 * app is currently looking at. Everything *about* that household — its name,
 * its members, its chores — belongs to TanStack Query, which knows how to
 * refetch it. This store knows one id and nothing else.
 *
 * It is persisted because reopening Homy in a different house than you left it
 * in is the kind of small wrongness that makes an app feel careless.
 */

interface HouseholdState {
  /** `null` before onboarding, or after leaving the last household. */
  readonly activeHouseholdId: string | null;
  /** Whether the persisted value has been read back yet. */
  readonly hydrated: boolean;
  setActiveHousehold: (householdId: string | null) => void;
  /**
   * Picks a household the caller is actually still in. Called after every
   * `households.list`: somebody who was removed from the active household must
   * not stay pointed at it.
   */
  reconcile: (availableIds: readonly string[]) => void;
}

export const useHouseholdStore = create<HouseholdState>()(
  persist(
    (set, get) => ({
      activeHouseholdId: null,
      hydrated: false,
      setActiveHousehold: (householdId) => set({ activeHouseholdId: householdId }),
      reconcile: (availableIds) => {
        const current = get().activeHouseholdId;
        if (current !== null && availableIds.includes(current)) return;
        set({ activeHouseholdId: availableIds[0] ?? null });
      },
    }),
    {
      name: 'household',
      storage: createJSONStorage(() => zustandStorage),
      // `hydrated` is derived from the rehydration callback, never stored.
      partialize: (state) => ({ activeHouseholdId: state.activeHouseholdId }),
      onRehydrateStorage: () => (state) => {
        state?.setActiveHousehold(state.activeHouseholdId);
        useHouseholdStore.setState({ hydrated: true });
      },
    },
  ),
);

/** The active household id, or `null`. Re-renders only when the id changes. */
export function useActiveHouseholdId(): string | null {
  return useHouseholdStore((state) => state.activeHouseholdId);
}
