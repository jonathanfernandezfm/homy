/**
 * A tiny seeded generator (mulberry32) so two runs of the demo seed produce the
 * same household. `Math.random` would make every run a different story, which
 * is exactly what a fixture must not be.
 */
export interface SeedRandom {
  /** Uniform in `[0, 1)`. */
  next(): number;
  int(exclusiveMax: number): number;
  chance(probability: number): boolean;
  pick<T>(items: readonly [T, ...T[]]): T;
  /** Picks by relative weight; heavier entries come up more often. */
  weighted<T>(entries: readonly (readonly [T, number])[]): T;
}

const MULTIPLIER = 0x6d2b79f5;
const MIX_A = 15;
const MIX_B = 7;
const MIX_C = 61;
const MIX_D = 14;
const TWO_POW_32 = 4294967296;

export function createSeedRandom(seed: number): SeedRandom {
  let state = seed >>> 0;

  const next = (): number => {
    state = (state + MULTIPLIER) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> MIX_A), 1 | value);
    value = (value + Math.imul(value ^ (value >>> MIX_B), MIX_C | value)) ^ value;
    return ((value ^ (value >>> MIX_D)) >>> 0) / TWO_POW_32;
  };

  const random: SeedRandom = {
    next,
    int: (exclusiveMax) => Math.floor(next() * exclusiveMax),
    chance: (probability) => next() < probability,
    pick: (items) => items[random.int(items.length)] ?? items[0],
    weighted: (entries) => {
      const total = entries.reduce((sum, [, weight]) => sum + weight, 0);
      let ticket = next() * total;
      for (const [value, weight] of entries) {
        ticket -= weight;
        if (ticket < 0) return value;
      }
      const last = entries.at(-1);
      if (last === undefined) throw new Error('weighted() needs at least one entry');
      return last[0];
    },
  };

  return random;
}
