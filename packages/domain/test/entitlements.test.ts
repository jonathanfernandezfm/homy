import { describe, expect, it } from 'vitest';
import { can, FEATURES, type Feature, PLANS, type Plan } from '../src/index.js';

describe('entitlements', () => {
  it('enumerates the plans and the gated features', () => {
    expect(PLANS).toEqual(['free', 'plus']);
    expect([...FEATURES].sort()).toEqual([
      'advancedStats',
      'multipleHouseholds',
      'passes',
      'qrStickers',
      'unlimitedCustomChores',
      'widgets',
    ]);
  });

  it('enables every feature on every plan for the MVP', () => {
    for (const plan of PLANS) {
      for (const feature of FEATURES) {
        expect(can(plan, feature)).toBe(true);
      }
    }
  });

  it('denies anything outside the table instead of assuming access', () => {
    expect(can('enterprise' as Plan, 'passes')).toBe(false);
    expect(can('free', 'timeTravel' as Feature)).toBe(false);
  });
});
