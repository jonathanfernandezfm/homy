/** Effort levels offered in the chore editor (1 = light … 5 = heavy). */
export const EFFORT_LEVELS = [1, 2, 3, 4, 5] as const;

export type Effort = (typeof EFFORT_LEVELS)[number];

export const EFFORT_POINTS: Readonly<Record<Effort, number>> = {
  1: 5,
  2: 10,
  3: 15,
  4: 20,
  5: 30,
};

export function pointsForEffort(effort: Effort): number {
  const points = EFFORT_POINTS[effort];
  if (points === undefined) throw new RangeError(`Effort out of range: ${effort}`);
  return points;
}

/** Passing a task costs twice what doing it earns, so it stays a real trade-off. */
export function passCost(chorePoints: number): number {
  return chorePoints * 2;
}

/** Whoever picks up a passed task earns the chore points again on top. */
export function passBonus(chorePoints: number): number {
  return chorePoints;
}

export interface PointsEntryDelta {
  readonly delta: number;
}

export function balanceOf(entries: readonly PointsEntryDelta[]): number {
  return entries.reduce((total, entry) => total + entry.delta, 0);
}
