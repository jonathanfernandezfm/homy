export const PLANS = ['free', 'plus'] as const;
export type Plan = (typeof PLANS)[number];

export const FEATURES = [
  'multipleHouseholds',
  'unlimitedCustomChores',
  'advancedStats',
  'qrStickers',
  'widgets',
  'passes',
] as const;
export type Feature = (typeof FEATURES)[number];

type FeatureTable = Readonly<Record<Feature, boolean>>;

const ALL_FEATURES: FeatureTable = {
  multipleHouseholds: true,
  unlimitedCustomChores: true,
  advancedStats: true,
  qrStickers: true,
  widgets: true,
  passes: true,
};

/**
 * The MVP ships everything on every plan. The table shape is what matters: when
 * a paywall lands, only these rows change, not the call sites.
 */
export const PLAN_FEATURES: Readonly<Record<Plan, FeatureTable>> = {
  free: ALL_FEATURES,
  plus: ALL_FEATURES,
};

export function can(plan: Plan, feature: Feature): boolean {
  return PLAN_FEATURES[plan]?.[feature] ?? false;
}
