import { type CatalogChore, CHORE_AREAS, CHORE_CATALOG, type ChoreArea } from '@homy/domain';

/**
 * The "pick your chores" screen, as data.
 *
 * The catalog itself lives in `@homy/domain` — it is the same list the API seeds
 * from, so a key ticked here is a key the server knows (spec §3.1). What belongs
 * to the client is the *arrangement*: which are ticked to begin with, which
 * section a chore sits in, and what the selection adds up to.
 */

export interface ChoreGroup {
  readonly area: ChoreArea;
  readonly chores: readonly CatalogChore[];
}

/**
 * The catalog grouped by area, in the domain's area order, with empty areas
 * dropped. Within a group the catalog's own order is kept: it goes from the
 * chore every home has to the one only some do.
 */
export function groupCatalogByArea(
  catalog: readonly CatalogChore[] = CHORE_CATALOG,
): readonly ChoreGroup[] {
  return CHORE_AREAS.map((area) => ({
    area,
    chores: catalog.filter((chore) => chore.area === area),
  })).filter((group) => group.chores.length > 0);
}

/**
 * What is ticked when the screen opens: the chores the catalog marks
 * `preselected` — the ones nearly every household has, so the common case is
 * "read it, tap Continue" (spec §1, "under one minute").
 */
export function defaultSelection(
  catalog: readonly CatalogChore[] = CHORE_CATALOG,
): readonly string[] {
  return catalog.filter((chore) => chore.preselected).map((chore) => chore.key);
}

/**
 * Adds or removes one key, keeping the result in catalog order.
 *
 * Order matters: `households.create` writes the starter chores in the order it
 * receives them, and that order becomes `sortOrder` — so the quick-log grid
 * would otherwise be shuffled by the sequence somebody happened to tap in.
 */
export function toggleSelection(
  selected: readonly string[],
  key: string,
  catalog: readonly CatalogChore[] = CHORE_CATALOG,
): readonly string[] {
  const next = new Set(selected);
  if (next.has(key)) next.delete(key);
  else next.add(key);
  return catalog.filter((chore) => next.has(chore.key)).map((chore) => chore.key);
}

/** Total points a day of the selected chores would be worth. Purely informative. */
export function selectionEffort(
  selected: readonly string[],
  catalog: readonly CatalogChore[] = CHORE_CATALOG,
): number {
  const chosen = new Set(selected);
  return catalog
    .filter((chore) => chosen.has(chore.key))
    .reduce((total, chore) => total + chore.points, 0);
}
