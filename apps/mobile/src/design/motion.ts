import { useMemo } from 'react';
import {
  ReduceMotion,
  useReducedMotion,
  type WithSpringConfig,
  type WithTimingConfig,
} from 'react-native-reanimated';

/**
 * Homy moves like something made of paper and felt: it settles, it does not
 * snap. Three springs cover everything (spec §6) — a press, a piece of content
 * arriving, and a sheet.
 *
 * Every preset carries `reduceMotion: ReduceMotion.System`, so Reanimated
 * shortens the animation to a jump when the operating system asks it to. The
 * `useMotion` hook below covers the cases a spring config cannot: a looping
 * shimmer, floating leaves, a number counting up.
 */

const SYSTEM = ReduceMotion.System;

/** Tile press: fast, barely any overshoot — it should feel like a button. */
export const pressSpring: WithSpringConfig = {
  mass: 0.6,
  damping: 18,
  stiffness: 320,
  overshootClamping: false,
  reduceMotion: SYSTEM,
};

/** Content settling into place: one soft bounce. */
export const enterSpring: WithSpringConfig = {
  mass: 0.9,
  damping: 15,
  stiffness: 180,
  reduceMotion: SYSTEM,
};

/** Sheets and anything large: slower, heavier, no overshoot at all. */
export const sheetSpring: WithSpringConfig = {
  mass: 1.1,
  damping: 22,
  stiffness: 150,
  overshootClamping: true,
  reduceMotion: SYSTEM,
};

/** Cross-fades, tint changes, skeleton shimmer. */
export const fadeTiming: WithTimingConfig = {
  duration: 220,
  reduceMotion: SYSTEM,
};

export const durations = {
  /** Haptic-fast: a tint flip, a checkbox. */
  instant: 120,
  fade: 220,
  /** Success sheet floating leaves, number count-up. */
  celebrate: 900,
  /** How long Undo stays offered after a log (spec §6). */
  undoWindow: 8000,
} as const;

/** How far a pressable squashes when held (spec §6). */
export const PRESS_SCALE = 0.96;

export interface Motion {
  /** True when the system asks for reduced motion. */
  readonly reduced: boolean;
  /** `0` when motion is reduced, so a duration can be multiplied by it. */
  readonly scale: number;
  /** `PRESS_SCALE`, or `1` when motion is reduced. */
  readonly pressScale: number;
  /** Whether a decorative, looping or continuous animation may run at all. */
  readonly allowsDecorativeMotion: boolean;
}

/**
 * The reduce-motion answer for the things Reanimated's own flag cannot reach:
 * decorative loops have to be *not started*, not shortened.
 */
export function useMotion(): Motion {
  const reduced = useReducedMotion();
  return useMemo<Motion>(
    () => ({
      reduced,
      scale: reduced ? 0 : 1,
      pressScale: reduced ? 1 : PRESS_SCALE,
      allowsDecorativeMotion: !reduced,
    }),
    [reduced],
  );
}
