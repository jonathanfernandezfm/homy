/**
 * The arithmetic behind every chart on the stats screen.
 *
 * Spec §2 says charts are hand-built with `react-native-svg` rather than pulled
 * from a library, which means all the geometry is ours — and geometry that
 * lives inside a component is geometry nobody can check. So every number a
 * chart draws is computed here, in plain functions over plain numbers, and the
 * components do nothing but turn the result into elements.
 *
 * Two conventions hold throughout:
 *
 * - **Angles are turns, clockwise from twelve o'clock.** `0` is straight up,
 *   `0.25` is three o'clock. Radians would be the same arithmetic with worse
 *   test failures, and degrees invite the off-by-90 every hand-built donut has.
 * - **Coordinates are SVG coordinates**, y growing downwards, so a taller bar
 *   has a *smaller* `y`.
 */

/** Two decimals is under a tenth of a pixel and keeps path strings short. */
function round(value: number): number {
  return Math.round(value * 100) / 100;
}

/* ------------------------------------------------------------------- axis */

/**
 * The ladder a bar chart's top gridline snaps to, times a power of ten.
 *
 * Rounder than the data and never below it: a column that touches the top of
 * the frame reads as "off the chart" even when it is simply the largest one.
 */
const AXIS_STEPS = [1, 2, 3, 4, 5, 6, 8, 10] as const;

export interface AxisScale {
  /** The value the top of the plot area stands for. Never zero. */
  readonly max: number;
  /** Values to draw a gridline at, ascending, `0` first. */
  readonly ticks: readonly number[];
}

/**
 * A readable maximum at or above `value`.
 *
 * Guards the empty case rather than returning zero: every consumer divides by
 * this, and a chart of nothing should draw a flat, honest baseline instead of
 * `NaN`.
 */
export function axisMax(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 1;
  const magnitude = 10 ** Math.floor(Math.log10(value));
  for (const step of AXIS_STEPS) {
    const candidate = step * magnitude;
    // The ladder is exact for integers; the epsilon covers a magnitude that
    // came back as 0.9999999 from `Math.log10`.
    if (candidate >= value - 1e-9) return candidate;
  }
  return 10 * magnitude;
}

/**
 * The scale for a chart whose largest column is `value`: a rounded maximum and
 * a middle gridline when one divides evenly. Never a fractional tick on a chart
 * that counts chores — half a chore is not a thing that happened.
 */
export function axisScale(value: number): AxisScale {
  const max = axisMax(value);
  const half = max / 2;
  const ticks = Number.isInteger(half) && half > 0 ? [0, half, max] : [0, max];
  return { max, ticks };
}

/**
 * Which columns get an x-axis label. A year of data is 52 columns and 52 dates
 * would be a grey smear, so labels are thinned to at most `maxLabels`, always
 * including the first and the last.
 */
export function axisLabelIndexes(count: number, maxLabels: number): readonly number[] {
  if (count <= 0 || maxLabels <= 0) return [];
  if (count === 1) return [0];
  if (count <= maxLabels) return Array.from({ length: count }, (_, index) => index);

  const stride = Math.ceil((count - 1) / (maxLabels - 1));
  const indexes: number[] = [];
  for (let index = 0; index < count - 1; index += stride) indexes.push(index);
  indexes.push(count - 1);
  // The stride can land the penultimate label right against the last one.
  const last = indexes[indexes.length - 2];
  if (last !== undefined && count - 1 - last < stride / 2) indexes.splice(indexes.length - 2, 1);
  return indexes;
}

/* ----------------------------------------------------------- stacked bars */

export interface StackPart {
  /** Whose slice of the column this is — a member id. */
  readonly key: string;
  readonly value: number;
}

export interface StackBucket {
  /** The bucket's own identity: the local date it starts on. */
  readonly key: string;
  readonly parts: readonly StackPart[];
}

export interface StackSegment {
  readonly key: string;
  readonly value: number;
  readonly y: number;
  readonly height: number;
}

export interface StackColumn {
  readonly key: string;
  readonly index: number;
  readonly x: number;
  readonly width: number;
  readonly total: number;
  /** Bottom-up, so the first part in a bucket sits on the baseline. */
  readonly segments: readonly StackSegment[];
}

export interface StackLayout {
  readonly width: number;
  readonly height: number;
  /** What the full height stands for; take it from `axisScale`. */
  readonly max: number;
  /** Gap between columns, squeezed automatically when there are many. */
  readonly gap?: number;
  readonly minBarWidth?: number;
}

const DEFAULT_GAP = 4;
const DEFAULT_MIN_BAR_WIDTH = 1;

/**
 * Lays a bucketed series out as stacked columns.
 *
 * Columns keep their slot whether or not anything happened in them — the API
 * returns every bucket of the period, empty ones included, and a chart that
 * skipped them would lie about the shape of a month (`summarize-stats.ts` makes
 * the same point about its own series).
 *
 * A zero part contributes no segment at all rather than a zero-height rectangle,
 * so a person who did nothing on Tuesday leaves no invisible sliver in the
 * middle of somebody else's bar.
 */
export function stackedColumns(
  buckets: readonly StackBucket[],
  layout: StackLayout,
): readonly StackColumn[] {
  const count = buckets.length;
  if (count === 0 || layout.width <= 0 || layout.height <= 0) return [];

  const slot = layout.width / count;
  const gap = Math.min(layout.gap ?? DEFAULT_GAP, slot / 2);
  const width = Math.max(layout.minBarWidth ?? DEFAULT_MIN_BAR_WIDTH, slot - gap);
  const max = layout.max > 0 ? layout.max : 1;

  return buckets.map((bucket, index) => {
    const segments: StackSegment[] = [];
    let cursor = layout.height;
    let total = 0;

    for (const part of bucket.parts) {
      if (!Number.isFinite(part.value) || part.value <= 0) continue;
      total += part.value;
      const height = (part.value / max) * layout.height;
      cursor -= height;
      segments.push({
        key: part.key,
        value: part.value,
        y: round(cursor),
        height: round(height),
      });
    }

    return {
      key: bucket.key,
      index,
      x: round(index * slot + (slot - width) / 2),
      width: round(width),
      total,
      segments,
    };
  });
}

/* ------------------------------------------------------------------ arcs */

export interface Point {
  readonly x: number;
  readonly y: number;
}

/** A point on a circle, `turn` measured clockwise from twelve o'clock. */
export function polarPoint(cx: number, cy: number, radius: number, turn: number): Point {
  const angle = turn * 2 * Math.PI;
  return { x: round(cx + radius * Math.sin(angle)), y: round(cy - radius * Math.cos(angle)) };
}

/** An open arc along one circle — the balance gauge's track and its fill. */
export function arcPath(
  cx: number,
  cy: number,
  radius: number,
  startTurn: number,
  endTurn: number,
): string {
  const from = polarPoint(cx, cy, radius, startTurn);
  const to = polarPoint(cx, cy, radius, endTurn);
  const largeArc = endTurn - startTurn > 0.5 ? 1 : 0;
  return `M ${from.x} ${from.y} A ${radius} ${radius} 0 ${largeArc} 1 ${to.x} ${to.y}`;
}

/**
 * One wedge of a donut: out along the start edge, round the outside, in along
 * the end edge, back round the inside.
 *
 * A wedge that covers the whole circle cannot be drawn as a single arc — its
 * two ends are the same point, and SVG draws nothing at all. So a full ring is
 * drawn as two half arcs, which is what a single-member household's share
 * chart is.
 */
export function annulusPath(
  cx: number,
  cy: number,
  outerRadius: number,
  innerRadius: number,
  startTurn: number,
  endTurn: number,
): string {
  const sweep = endTurn - startTurn;
  if (sweep >= 1) {
    const outerTop = polarPoint(cx, cy, outerRadius, 0);
    const outerBottom = polarPoint(cx, cy, outerRadius, 0.5);
    const innerTop = polarPoint(cx, cy, innerRadius, 0);
    const innerBottom = polarPoint(cx, cy, innerRadius, 0.5);
    return [
      `M ${outerTop.x} ${outerTop.y}`,
      `A ${outerRadius} ${outerRadius} 0 0 1 ${outerBottom.x} ${outerBottom.y}`,
      `A ${outerRadius} ${outerRadius} 0 0 1 ${outerTop.x} ${outerTop.y}`,
      `M ${innerTop.x} ${innerTop.y}`,
      `A ${innerRadius} ${innerRadius} 0 0 0 ${innerBottom.x} ${innerBottom.y}`,
      `A ${innerRadius} ${innerRadius} 0 0 0 ${innerTop.x} ${innerTop.y}`,
      'Z',
    ].join(' ');
  }

  const largeArc = sweep > 0.5 ? 1 : 0;
  const outerStart = polarPoint(cx, cy, outerRadius, startTurn);
  const outerEnd = polarPoint(cx, cy, outerRadius, endTurn);
  const innerEnd = polarPoint(cx, cy, innerRadius, endTurn);
  const innerStart = polarPoint(cx, cy, innerRadius, startTurn);
  return [
    `M ${outerStart.x} ${outerStart.y}`,
    `A ${outerRadius} ${outerRadius} 0 ${largeArc} 1 ${outerEnd.x} ${outerEnd.y}`,
    `L ${innerEnd.x} ${innerEnd.y}`,
    `A ${innerRadius} ${innerRadius} 0 ${largeArc} 0 ${innerStart.x} ${innerStart.y}`,
    'Z',
  ].join(' ');
}

export interface DonutInput {
  readonly key: string;
  readonly value: number;
}

export interface DonutSlice {
  readonly key: string;
  readonly path: string;
  /** This slice's share of the whole, 0–1. */
  readonly fraction: number;
}

export interface DonutLayout {
  readonly cx: number;
  readonly cy: number;
  readonly outerRadius: number;
  readonly innerRadius: number;
}

/**
 * A donut of shares, clockwise from twelve o'clock in the order given.
 *
 * Values of zero are dropped rather than drawn as hairlines: a household where
 * one person did everything should show one ring, not one ring and two invisible
 * seams. When *nothing* was done there are no slices at all, and the chart draws
 * its empty state.
 */
export function donutSlices(
  values: readonly DonutInput[],
  layout: DonutLayout,
): readonly DonutSlice[] {
  const positive = values.filter((entry) => Number.isFinite(entry.value) && entry.value > 0);
  const total = positive.reduce((sum, entry) => sum + entry.value, 0);
  if (total <= 0) return [];

  const slices: DonutSlice[] = [];
  let cursor = 0;
  positive.forEach((entry, index) => {
    const fraction = entry.value / total;
    // The last slice is closed against 1 rather than against its own fraction,
    // so rounding cannot leave a sliver of background showing at the top.
    const end = index === positive.length - 1 ? 1 : cursor + fraction;
    slices.push({
      key: entry.key,
      fraction,
      path: annulusPath(layout.cx, layout.cy, layout.outerRadius, layout.innerRadius, cursor, end),
    });
    cursor = end;
  });

  return slices;
}

/**
 * The balance gauge: a half ring from nine o'clock over the top to three
 * o'clock, filled from the left in proportion to the score.
 */
export const GAUGE_START_TURN = 0.75;
export const GAUGE_SWEEP_TURNS = 0.5;

export function gaugeArcPath(cx: number, cy: number, radius: number, fraction: number): string {
  const clamped = Number.isFinite(fraction) ? Math.min(1, Math.max(0, fraction)) : 0;
  return arcPath(cx, cy, radius, GAUGE_START_TURN, GAUGE_START_TURN + GAUGE_SWEEP_TURNS * clamped);
}

/* ------------------------------------------------------------- split bar */

/**
 * Widths for a single horizontal bar split between several people, summing to
 * exactly `width`.
 *
 * Largest-remainder rather than plain rounding, because a chore done three
 * times by three people is three thirds, and three rounded thirds are not a
 * whole bar. Zero stays zero: somebody who did none of it gets no sliver.
 */
export function splitWidths(values: readonly number[], width: number): readonly number[] {
  const positive = values.map((value) => (Number.isFinite(value) && value > 0 ? value : 0));
  const total = positive.reduce((sum, value) => sum + value, 0);
  if (total <= 0 || width <= 0) return positive.map(() => 0);

  const exact = positive.map((value) => (value / total) * width);
  const floors = exact.map((value) => Math.floor(value));
  let remainder = Math.round(width - floors.reduce((sum, value) => sum + value, 0));

  const order = exact
    .map((value, index) => ({ index, remainder: value - Math.floor(value) }))
    .filter((entry) => positive[entry.index] !== 0)
    .sort((a, b) => b.remainder - a.remainder);

  const widths = [...floors];
  for (const entry of order) {
    if (remainder <= 0) break;
    widths[entry.index] = (widths[entry.index] ?? 0) + 1;
    remainder -= 1;
  }

  return widths;
}
