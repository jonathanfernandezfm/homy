import { describe, expect, it } from 'vitest';
import {
  annulusPath,
  arcPath,
  axisLabelIndexes,
  axisMax,
  axisScale,
  donutSlices,
  gaugeArcPath,
  polarPoint,
  type StackBucket,
  splitWidths,
  stackedColumns,
} from '../src/features/stats/chart-geometry';

describe('axisMax', () => {
  it('leaves a small count exactly where it is', () => {
    expect(axisMax(3)).toBe(3);
    expect(axisMax(6)).toBe(6);
  });

  it('rounds up to the next rung of the ladder', () => {
    expect(axisMax(7)).toBe(8);
    expect(axisMax(9)).toBe(10);
    expect(axisMax(12)).toBe(20);
    expect(axisMax(61)).toBe(80);
  });

  it('never returns zero, so nothing ever divides by it', () => {
    expect(axisMax(0)).toBe(1);
    expect(axisMax(-4)).toBe(1);
    expect(axisMax(Number.NaN)).toBe(1);
  });

  it('is never below the value it was given', () => {
    for (let value = 1; value <= 500; value += 1) {
      expect(axisMax(value)).toBeGreaterThanOrEqual(value);
    }
  });
});

describe('axisScale', () => {
  it('draws a middle gridline when one divides evenly', () => {
    expect(axisScale(7)).toEqual({ max: 8, ticks: [0, 4, 8] });
  });

  it('draws only the baseline and the top when a half would be fractional', () => {
    expect(axisScale(3)).toEqual({ max: 3, ticks: [0, 3] });
  });
});

describe('axisLabelIndexes', () => {
  it('labels every column of a short series', () => {
    expect(axisLabelIndexes(5, 6)).toEqual([0, 1, 2, 3, 4]);
  });

  it('always labels the first and the last', () => {
    const indexes = axisLabelIndexes(30, 5);
    expect(indexes[0]).toBe(0);
    expect(indexes[indexes.length - 1]).toBe(29);
  });

  it('thins a year of weeks down to something readable', () => {
    expect(axisLabelIndexes(52, 5).length).toBeLessThanOrEqual(5);
  });

  it('never crowds the last two labels together', () => {
    for (let count = 8; count <= 120; count += 1) {
      const indexes = axisLabelIndexes(count, 5);
      const last = indexes[indexes.length - 1] ?? 0;
      const previous = indexes[indexes.length - 2] ?? 0;
      const stride = Math.ceil((count - 1) / 4);
      expect(last - previous).toBeGreaterThanOrEqual(stride / 2);
    }
  });

  it('has nothing to label when there is nothing there', () => {
    expect(axisLabelIndexes(0, 5)).toEqual([]);
  });
});

describe('stackedColumns', () => {
  const buckets: readonly StackBucket[] = [
    {
      key: 'a',
      parts: [
        { key: 'ana', value: 2 },
        { key: 'luis', value: 1 },
      ],
    },
    {
      key: 'b',
      parts: [
        { key: 'ana', value: 0 },
        { key: 'luis', value: 0 },
      ],
    },
  ];

  it('stacks from the baseline upwards', () => {
    const columns = stackedColumns(buckets, { width: 100, height: 60, max: 3, gap: 0 });
    const first = columns[0];
    expect(first?.total).toBe(3);
    // Two of three, so forty of sixty pixels, sitting on the floor.
    expect(first?.segments[0]).toEqual({ key: 'ana', value: 2, y: 20, height: 40 });
    expect(first?.segments[1]).toEqual({ key: 'luis', value: 1, y: 0, height: 20 });
  });

  it('keeps the slot of a bucket in which nothing happened', () => {
    const columns = stackedColumns(buckets, { width: 100, height: 60, max: 3, gap: 0 });
    expect(columns).toHaveLength(2);
    expect(columns[1]?.segments).toEqual([]);
    expect(columns[1]?.x).toBe(50);
  });

  it('draws no sliver for somebody who did nothing that day', () => {
    const columns = stackedColumns(
      [
        {
          key: 'a',
          parts: [
            { key: 'ana', value: 0 },
            { key: 'luis', value: 2 },
          ],
        },
      ],
      { width: 40, height: 40, max: 4, gap: 0 },
    );
    expect(columns[0]?.segments.map((segment) => segment.key)).toEqual(['luis']);
  });

  it('squeezes the gap rather than the bar when the series is long', () => {
    const many: StackBucket[] = Array.from({ length: 90 }, (_, index) => ({
      key: String(index),
      parts: [{ key: 'ana', value: 1 }],
    }));
    const columns = stackedColumns(many, { width: 300, height: 60, max: 2, gap: 4 });
    // 300 / 90 is a 3.3 px slot; a 4 px gap would leave no bar at all.
    expect(columns[0]?.width).toBeGreaterThan(1);
    expect(columns[0]?.width).toBeLessThan(3.4);
  });

  it('never leaves a bar taller than the plot area', () => {
    const columns = stackedColumns([{ key: 'a', parts: [{ key: 'ana', value: 5 }] }], {
      width: 20,
      height: 50,
      max: 5,
    });
    expect(columns[0]?.segments[0]?.y).toBe(0);
    expect(columns[0]?.segments[0]?.height).toBe(50);
  });

  it('has nothing to lay out in an empty frame', () => {
    expect(stackedColumns(buckets, { width: 0, height: 60, max: 3 })).toEqual([]);
    expect(stackedColumns([], { width: 100, height: 60, max: 3 })).toEqual([]);
  });
});

describe('polarPoint', () => {
  it('puts a zero turn straight up', () => {
    expect(polarPoint(50, 50, 10, 0)).toEqual({ x: 50, y: 40 });
  });

  it('runs clockwise', () => {
    expect(polarPoint(50, 50, 10, 0.25)).toEqual({ x: 60, y: 50 });
    expect(polarPoint(50, 50, 10, 0.5)).toEqual({ x: 50, y: 60 });
    expect(polarPoint(50, 50, 10, 0.75)).toEqual({ x: 40, y: 50 });
  });
});

describe('arcPath', () => {
  it('takes the short way round for less than half a turn', () => {
    expect(arcPath(50, 50, 10, 0, 0.25)).toBe('M 50 40 A 10 10 0 0 1 60 50');
  });

  it('flags the long way for more than half a turn', () => {
    expect(arcPath(50, 50, 10, 0, 0.75)).toContain('A 10 10 0 1 1');
  });
});

describe('annulusPath', () => {
  it('closes a wedge back along the inner circle', () => {
    const path = annulusPath(50, 50, 20, 10, 0, 0.25);
    expect(path.startsWith('M 50 30')).toBe(true);
    expect(path).toContain('L 60 50');
    expect(path.endsWith('Z')).toBe(true);
  });

  it('draws a whole ring as two arcs, because one arc draws nothing', () => {
    const path = annulusPath(50, 50, 20, 10, 0, 1);
    expect(path.match(/A /g)).toHaveLength(4);
  });
});

describe('donutSlices', () => {
  const layout = { cx: 50, cy: 50, outerRadius: 40, innerRadius: 24 };

  it('gives each value its share of the circle', () => {
    const slices = donutSlices(
      [
        { key: 'ana', value: 3 },
        { key: 'luis', value: 1 },
      ],
      layout,
    );
    expect(slices.map((slice) => slice.key)).toEqual(['ana', 'luis']);
    expect(slices[0]?.fraction).toBeCloseTo(0.75);
    expect(slices[1]?.fraction).toBeCloseTo(0.25);
  });

  it('drops the people who did nothing rather than drawing invisible seams', () => {
    const slices = donutSlices(
      [
        { key: 'ana', value: 4 },
        { key: 'luis', value: 0 },
      ],
      layout,
    );
    expect(slices.map((slice) => slice.key)).toEqual(['ana']);
  });

  it('draws one person carrying everything as a full ring', () => {
    const slices = donutSlices([{ key: 'ana', value: 4 }], layout);
    expect(slices[0]?.fraction).toBe(1);
    expect(slices[0]?.path.match(/A /g)).toHaveLength(4);
  });

  it('has nothing to draw when nothing was done', () => {
    expect(donutSlices([{ key: 'ana', value: 0 }], layout)).toEqual([]);
    expect(donutSlices([], layout)).toEqual([]);
  });
});

describe('gaugeArcPath', () => {
  it(`starts at nine o'clock`, () => {
    expect(gaugeArcPath(50, 50, 20, 0).startsWith('M 30 50')).toBe(true);
  });

  it(`reaches three o'clock at a perfect score`, () => {
    expect(gaugeArcPath(50, 50, 20, 1).endsWith('70 50')).toBe(true);
  });

  it('stands straight up at half', () => {
    expect(gaugeArcPath(50, 50, 20, 0.5).endsWith('50 30')).toBe(true);
  });

  it('clamps anything outside nought to one', () => {
    expect(gaugeArcPath(50, 50, 20, 4)).toBe(gaugeArcPath(50, 50, 20, 1));
    expect(gaugeArcPath(50, 50, 20, -2)).toBe(gaugeArcPath(50, 50, 20, 0));
    expect(gaugeArcPath(50, 50, 20, Number.NaN)).toBe(gaugeArcPath(50, 50, 20, 0));
  });
});

describe('splitWidths', () => {
  it('splits a bar in proportion', () => {
    expect(splitWidths([3, 1], 100)).toEqual([75, 25]);
  });

  it('always fills the bar exactly, thirds included', () => {
    const widths = splitWidths([1, 1, 1], 100);
    expect(widths.reduce((sum, value) => sum + value, 0)).toBe(100);
  });

  it('gives nothing to somebody who did none of it', () => {
    const widths = splitWidths([0, 5], 60);
    expect(widths[0]).toBe(0);
    expect(widths[1]).toBe(60);
  });

  it('draws nothing at all when nothing was done', () => {
    expect(splitWidths([0, 0], 60)).toEqual([0, 0]);
    expect(splitWidths([1, 1], 0)).toEqual([0, 0]);
  });

  it('never hands a rounding pixel to an empty share', () => {
    for (const width of [7, 13, 41, 99]) {
      const widths = splitWidths([0, 1, 1, 1], width);
      expect(widths[0]).toBe(0);
      expect(widths.reduce((sum, value) => sum + value, 0)).toBe(width);
    }
  });
});
