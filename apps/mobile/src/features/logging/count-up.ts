import { useEffect, useState } from 'react';

/**
 * A number that counts up to itself once, for the points on the success sheet
 * (spec §6, "number count-up for points").
 *
 * Plain state on an interval rather than Reanimated: the value has to be read by
 * `PointsBadge`, which renders text, and a shared value cannot cross into the
 * React tree without a worklet reading it back. Twelve steps over half a second
 * is enough to feel like a tally and not so many that a modal re-renders itself
 * to death.
 */

const STEPS = 12;
const STEP_MS = 40;

export function useCountUp(target: number, animate: boolean): number {
  const [value, setValue] = useState(animate ? 0 : target);

  useEffect(() => {
    // Reduce-motion, or a number that is already there: show the answer.
    if (!animate) {
      setValue(target);
      return;
    }
    let step = 0;
    setValue(0);
    const timer = setInterval(() => {
      step += 1;
      // Rounded from the fraction each time rather than accumulated, so the last
      // step always lands exactly on the target.
      setValue(Math.round((target * step) / STEPS));
      if (step >= STEPS) clearInterval(timer);
    }, STEP_MS);
    return () => clearInterval(timer);
  }, [animate, target]);

  return value;
}
