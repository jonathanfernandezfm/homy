import { create } from 'zustand';

/**
 * The half-made household, between the screen that names it and the screen that
 * picks its chores.
 *
 * `households.create` takes the name, the zone and the starter chores in one
 * call (spec §4) — all or nothing, so a person cannot end up owning a nameless
 * home because the second screen failed. That means the name has to be held
 * somewhere while they choose, and it is held here rather than in route params:
 * a household name is the reader's own words, and words do not belong in a URL
 * the web preview shows in the address bar.
 *
 * Deliberately *not* persisted, unlike `household-store`. An abandoned draft is
 * abandoned; resurrecting it three days later would be a small haunting.
 */

export interface HouseholdDraft {
  readonly name: string;
  readonly timezone: string;
}

interface DraftState {
  /** `null` until the create-household screen has been through. */
  readonly draft: HouseholdDraft | null;
  setDraft: (draft: HouseholdDraft) => void;
  clearDraft: () => void;
}

export const useHouseholdDraftStore = create<DraftState>()((set) => ({
  draft: null,
  setDraft: (draft) => set({ draft }),
  clearDraft: () => set({ draft: null }),
}));

/** The current draft, or `null`. Re-renders only when the draft changes. */
export function useHouseholdDraft(): HouseholdDraft | null {
  return useHouseholdDraftStore((state) => state.draft);
}
