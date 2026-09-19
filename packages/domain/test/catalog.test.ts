import { describe, expect, it } from 'vitest';
import {
  CHORE_AREAS,
  CHORE_CATALOG,
  catalogNameKey,
  EFFORT_POINTS,
  ICON_KEYS,
} from '../src/index.js';

describe('CHORE_CATALOG', () => {
  it('offers 24 starter chores with unique keys', () => {
    expect(CHORE_CATALOG).toHaveLength(24);
    expect(new Set(CHORE_CATALOG.map((chore) => chore.key)).size).toBe(24);
  });

  it('uses kebab-case keys so they can be used as translation keys', () => {
    for (const chore of CHORE_CATALOG) {
      expect(chore.key).toMatch(/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/);
      expect(chore.iconKey).toMatch(/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/);
    }
  });

  it('covers every area at least once, and nothing else', () => {
    const used = new Set(CHORE_CATALOG.map((chore) => chore.area));
    expect([...used].sort()).toEqual([...CHORE_AREAS].sort());
  });

  it('derives points from the effort table', () => {
    for (const chore of CHORE_CATALOG) {
      expect(chore.points).toBe(EFFORT_POINTS[chore.effort]);
    }
  });

  it('draws every icon from the shared registry', () => {
    for (const chore of CHORE_CATALOG) {
      expect(ICON_KEYS).toContain(chore.iconKey);
    }
  });

  it('preselects the everyday chores without preselecting everything', () => {
    const preselected = CHORE_CATALOG.filter((chore) => chore.preselected);
    expect(preselected.length).toBeGreaterThan(0);
    expect(preselected.length).toBeLessThan(CHORE_CATALOG.length);
    expect(preselected.map((chore) => chore.key)).toContain('wash-dishes');
  });
});

describe('ICON_KEYS', () => {
  it('has no duplicates', () => {
    expect(new Set(ICON_KEYS).size).toBe(ICON_KEYS.length);
  });

  it('adds generic icons on top of the catalog ones', () => {
    for (const extra of ['sparkle', 'leaf', 'heart', 'star', 'box', 'cat']) {
      expect(ICON_KEYS).toContain(extra);
    }
    expect(ICON_KEYS.length).toBeGreaterThan(CHORE_CATALOG.length);
  });
});

describe('catalogNameKey', () => {
  it('points at the client translation bundle, since names are not domain data', () => {
    expect(catalogNameKey('wash-dishes')).toBe('chore.wash-dishes');
    for (const chore of CHORE_CATALOG) {
      expect(catalogNameKey(chore.key)).toBe(`chore.${chore.key}`);
    }
  });
});
