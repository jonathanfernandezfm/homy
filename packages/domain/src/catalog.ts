import type { Effort } from './points.js';
import { pointsForEffort } from './points.js';

export const CHORE_AREAS = [
  'kitchen',
  'laundry',
  'cleaning',
  'bathroom',
  'outdoor',
  'pets',
  'errands',
] as const;
export type ChoreArea = (typeof CHORE_AREAS)[number];

/** Icons used by the starter catalog, one per chore. */
const CATALOG_ICON_KEYS = [
  'dishes',
  'cooking-pot',
  'fridge',
  'table',
  'trash',
  'washing-machine',
  'hanger',
  'iron',
  'broom',
  'vacuum',
  'mop',
  'duster',
  'window',
  'bed',
  'toilet',
  'shower',
  'watering-can',
  'recycling',
  'lawn',
  'pet-bowl',
  'dog-walk',
  'litter-box',
  'groceries',
  'mailbox',
] as const;

/** Extra icons offered in the picker for custom chores. */
const GENERIC_ICON_KEYS = [
  'sparkle',
  'leaf',
  'heart',
  'star',
  'box',
  'car',
  'baby',
  'book',
  'wrench',
  'lightbulb',
  'bottle',
  'cat',
] as const;

export const ICON_KEYS = [...CATALOG_ICON_KEYS, ...GENERIC_ICON_KEYS] as const;
export type IconKey = (typeof ICON_KEYS)[number];

export interface CatalogChore {
  readonly key: string;
  readonly iconKey: IconKey;
  readonly area: ChoreArea;
  readonly effort: Effort;
  readonly points: number;
  /** Ticked by default on the onboarding "pick your chores" screen. */
  readonly preselected: boolean;
}

type CatalogSeed = readonly [
  key: string,
  iconKey: IconKey,
  area: ChoreArea,
  effort: Effort,
  preselected: boolean,
];

const CATALOG_SEEDS: readonly CatalogSeed[] = [
  ['wash-dishes', 'dishes', 'kitchen', 2, true],
  ['cook-dinner', 'cooking-pot', 'kitchen', 3, true],
  ['clean-fridge', 'fridge', 'kitchen', 3, false],
  ['wipe-table', 'table', 'kitchen', 1, true],
  ['take-out-trash', 'trash', 'kitchen', 1, true],
  ['run-laundry', 'washing-machine', 'laundry', 2, true],
  ['hang-laundry', 'hanger', 'laundry', 2, false],
  ['iron-clothes', 'iron', 'laundry', 3, false],
  ['sweep-floors', 'broom', 'cleaning', 2, true],
  ['vacuum-floors', 'vacuum', 'cleaning', 2, true],
  ['mop-floors', 'mop', 'cleaning', 3, false],
  ['dust-surfaces', 'duster', 'cleaning', 2, false],
  ['clean-windows', 'window', 'cleaning', 3, false],
  ['make-beds', 'bed', 'cleaning', 1, false],
  ['clean-toilet', 'toilet', 'bathroom', 2, true],
  ['clean-shower', 'shower', 'bathroom', 3, false],
  ['water-plants', 'watering-can', 'outdoor', 1, true],
  ['sort-recycling', 'recycling', 'outdoor', 1, true],
  ['mow-lawn', 'lawn', 'outdoor', 4, false],
  ['feed-pets', 'pet-bowl', 'pets', 1, true],
  ['walk-dog', 'dog-walk', 'pets', 2, false],
  ['clean-litter-box', 'litter-box', 'pets', 2, false],
  ['buy-groceries', 'groceries', 'errands', 3, true],
  ['collect-mail', 'mailbox', 'errands', 1, false],
];

export const CHORE_CATALOG: readonly CatalogChore[] = CATALOG_SEEDS.map(
  ([key, iconKey, area, effort, preselected]) => ({
    key,
    iconKey,
    area,
    effort,
    points: pointsForEffort(effort),
    preselected,
  }),
);

const CATALOG_BY_KEY = new Map(CHORE_CATALOG.map((chore) => [chore.key, chore]));

export function catalogChore(key: string): CatalogChore | null {
  return CATALOG_BY_KEY.get(key) ?? null;
}

/**
 * Catalog chores carry no display name: clients translate `chore.<key>` so the
 * same household reads its chores in each member's own language.
 */
export function catalogNameKey(key: string): string {
  return `chore.${key}`;
}
