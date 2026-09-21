import { describe, expect, it } from 'vitest';
import {
  buildWidgetSnapshot,
  parseWidgetSnapshot,
  serializeWidgetSnapshot,
  WIDGET_CHORE_LIMIT,
  WIDGET_SNAPSHOT_VERSION,
  type WidgetChoreInput,
} from '../src/features/homescreen/widget-snapshot';
import { buildWidgetModel } from '../src/features/homescreen/widget-view-model';

const LABELS = { title: 'Homy', empty: 'Open Homy to pick your chores.' };

function chore(partial: Partial<WidgetChoreInput> & { id: string }): WidgetChoreInput {
  return {
    name: `Chore ${partial.id}`,
    pointsLabel: '10 pts',
    isFavorite: false,
    sortOrder: 0,
    ...partial,
  };
}

describe('buildWidgetSnapshot', () => {
  it('puts favourites first, then the household’s own order', () => {
    const snapshot = buildWidgetSnapshot({
      householdName: 'Casa Demo',
      labels: LABELS,
      chores: [
        chore({ id: 'a', sortOrder: 0 }),
        chore({ id: 'b', sortOrder: 1 }),
        chore({ id: 'c', sortOrder: 9, isFavorite: true }),
        chore({ id: 'd', sortOrder: 2, isFavorite: true }),
      ],
    });

    expect(snapshot.chores.map((entry) => entry.id)).toEqual(['d', 'c', 'a', 'b']);
    expect(snapshot.householdName).toBe('Casa Demo');
    expect(snapshot.version).toBe(WIDGET_SNAPSHOT_VERSION);
  });

  it('never offers more tiles than the widget holds', () => {
    const snapshot = buildWidgetSnapshot({
      householdName: null,
      labels: LABELS,
      chores: Array.from({ length: 20 }, (_, index) =>
        chore({ id: `c${index}`, sortOrder: index }),
      ),
    });
    expect(snapshot.chores).toHaveLength(WIDGET_CHORE_LIMIT);
  });

  it('drops a chore whose id could not stand in a link', () => {
    // A tile with no link to open would do nothing at all, which is worse than
    // not being there — and an id with a slash in it would change the URL.
    const snapshot = buildWidgetSnapshot({
      householdName: null,
      labels: LABELS,
      chores: [chore({ id: '../../settings' }), chore({ id: 'ok-1' }), chore({ id: '' })],
    });
    expect(snapshot.chores.map((entry) => entry.id)).toEqual(['ok-1']);
  });

  it('carries nothing but ids, names and points — never a token or a cookie', () => {
    const snapshot = buildWidgetSnapshot({
      householdName: 'Casa Demo',
      labels: LABELS,
      chores: [chore({ id: 'ok-1' })],
    });
    const first = snapshot.chores[0];
    expect(first === undefined ? [] : Object.keys(first).sort()).toEqual([
      'id',
      'name',
      'pointsLabel',
    ]);
    expect(Object.keys(snapshot).sort()).toEqual(['chores', 'householdName', 'labels', 'version']);
  });

  it('clamps a name long enough to bloat the stored value', () => {
    const snapshot = buildWidgetSnapshot({
      householdName: null,
      labels: LABELS,
      chores: [chore({ id: 'ok-1', name: 'n'.repeat(5_000) })],
    });
    expect((snapshot.chores[0]?.name.length ?? 0) <= 120).toBe(true);
  });
});

describe('parseWidgetSnapshot', () => {
  it('reads back what was written', () => {
    const snapshot = buildWidgetSnapshot({
      householdName: 'Casa Demo',
      labels: LABELS,
      chores: [chore({ id: 'ok-1' }), chore({ id: 'ok-2' })],
    });
    expect(parseWidgetSnapshot(serializeWidgetSnapshot(snapshot))).toEqual(snapshot);
  });

  it('is total: every hostile or broken value reads as nothing to draw', () => {
    // This runs inside a headless task where a throw is an Android crash and
    // nothing else — no screen, no reporter, no person to tell.
    const hostile = [
      null,
      undefined,
      '',
      'not json',
      '[]',
      'null',
      '"a string"',
      '{"version":0}',
      '{"version":999,"chores":[],"labels":{"title":"a","empty":"b"}}',
      // A snapshot with no labels cannot say anything, so it says nothing.
      '{"version":1,"chores":[]}',
      '{"version":1,"chores":[],"labels":{"title":"a"}}',
    ];
    for (const raw of hostile) {
      expect(parseWidgetSnapshot(raw as string | null), String(raw)).toBeNull();
    }
  });

  it('keeps the readable chores and drops the rest rather than the whole snapshot', () => {
    const raw = JSON.stringify({
      version: WIDGET_SNAPSHOT_VERSION,
      householdName: 'Casa Demo',
      labels: LABELS,
      chores: [
        { id: 'ok-1', name: 'Sweep', pointsLabel: '10 pts' },
        { id: '../escape', name: 'Nope', pointsLabel: '10 pts' },
        { id: 'ok-2', name: '', pointsLabel: '10 pts' },
        42,
        null,
        { id: 'ok-3', name: 'Wipe', pointsLabel: '5 pts' },
      ],
    });
    expect(parseWidgetSnapshot(raw)?.chores.map((entry) => entry.id)).toEqual(['ok-1', 'ok-3']);
  });

  it('never trusts a stored array longer than the widget holds', () => {
    const raw = JSON.stringify({
      version: WIDGET_SNAPSHOT_VERSION,
      householdName: null,
      labels: LABELS,
      chores: Array.from({ length: 50 }, (_, index) => ({
        id: `c${index}`,
        name: 'Chore',
        pointsLabel: '5 pts',
      })),
    });
    expect(parseWidgetSnapshot(raw)?.chores.length).toBe(WIDGET_CHORE_LIMIT);
  });
});

describe('buildWidgetModel', () => {
  it('draws a household’s four chores as two rows of two, each its own link', () => {
    const snapshot = buildWidgetSnapshot({
      householdName: 'Casa Demo',
      labels: LABELS,
      chores: ['a', 'b', 'c', 'd'].map((id, index) => chore({ id, sortOrder: index })),
    });
    const model = buildWidgetModel(snapshot);

    expect(model.title).toBe('Casa Demo');
    expect(model.emptyLabel).toBeNull();
    expect(model.rows.map((row) => row.length)).toEqual([2, 2]);
    expect(model.rows[0]?.[0]?.uri).toBe('homy://log/a?source=widget');
    expect(model.rows[1]?.[1]?.uri).toBe('homy://log/d?source=widget');
  });

  it('leaves an odd tile alone in the last row rather than stretching it', () => {
    const snapshot = buildWidgetSnapshot({
      householdName: null,
      labels: LABELS,
      chores: [chore({ id: 'a' }), chore({ id: 'b' }), chore({ id: 'c' })],
    });
    expect(buildWidgetModel(snapshot).rows.map((row) => row.length)).toEqual([2, 1]);
  });

  it('says one honest line when there is nothing behind it', () => {
    // Signed out, or never opened. What it must not do is keep drawing the
    // previous household's chores on somebody else's home screen.
    const empty = buildWidgetSnapshot({ householdName: null, labels: LABELS, chores: [] });
    expect(buildWidgetModel(empty)).toMatchObject({ rows: [], emptyLabel: LABELS.empty });
    expect(buildWidgetModel(null).rows).toEqual([]);
    expect(buildWidgetModel(null).emptyLabel).not.toBeNull();
  });

  it('tells a screen reader what the tile is and what it is worth', () => {
    const snapshot = buildWidgetSnapshot({
      householdName: null,
      labels: LABELS,
      chores: [chore({ id: 'a', name: 'Wipe the table', pointsLabel: '10 pts' })],
    });
    expect(buildWidgetModel(snapshot).rows[0]?.[0]?.accessibilityLabel).toBe(
      'Wipe the table, 10 pts',
    );
  });
});
