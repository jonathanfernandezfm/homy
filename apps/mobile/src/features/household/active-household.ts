/**
 * Which household the app looks at next, when the current one stops being an
 * option.
 *
 * This is the small piece of state that can go wrong quietly and expensively.
 * The active household id is a *pointer into a list*, and three things can
 * invalidate it: leaving, being removed by an owner, and joining on another
 * device. If the pointer survives any of those, every household-scoped query
 * keeps asking for a household this person is no longer in — which the API
 * answers with `FORBIDDEN not_a_member` (spec §4), over and over, on every
 * screen at once.
 *
 * `household-store.reconcile` already covers the slow path: it runs after every
 * `households.list` and drops a pointer that is no longer in the answer. What
 * it cannot cover is the *window* — the moment between the leave succeeding and
 * the refetch landing, during which the screens on top are still mounted and
 * still fetching. So the leaving screen moves the pointer itself, immediately,
 * from what it already knows, and the refetch merely confirms it.
 *
 * Pure: a list, an id, and the answer.
 */

/** Anything with an id — the switcher's summaries, or a bare list of ids. */
export interface HouseholdIdentity {
  readonly id: string;
}

/**
 * Where to point after `departedId` stops being available.
 *
 * The current pointer is kept whenever it is still valid, so leaving a
 * *different* household than the one being looked at does not move the app.
 * Otherwise the first remaining household wins — `households.list` is ordered
 * by membership age (`list-households.ts`), so that is the home somebody has
 * been in longest, which is the least surprising place to land.
 *
 * `null` means there is nowhere to go: the session gate reads that and sends
 * them to onboarding to create or join one.
 */
export function householdAfterLeaving(
  households: readonly HouseholdIdentity[],
  departedId: string,
  currentId: string | null,
): string | null {
  const remaining = households.filter((household) => household.id !== departedId);
  if (currentId !== null && currentId !== departedId) {
    if (remaining.some((household) => household.id === currentId)) return currentId;
  }
  return remaining[0]?.id ?? null;
}

/**
 * Whether switching to `targetId` is a real change.
 *
 * Tapping the household you are already in should close the switcher and do
 * nothing else: re-setting the same id would still notify every subscriber of
 * the store and re-run four queries on Home for no new information.
 */
export function isDifferentHousehold(targetId: string, currentId: string | null): boolean {
  return targetId !== currentId;
}
