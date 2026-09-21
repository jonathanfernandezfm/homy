import type { ReactionEmoji } from '@homy/domain';
import { describe, expect, it } from 'vitest';
import {
  applyReactionsToPages,
  type FeedLogRow,
  type FeedPageShape,
  type FeedPassRow,
  type FeedRow,
  feedRows,
  groupFeedByDay,
  reactionSummaryOf,
} from '../src/features/activity/feed-model';

const MADRID = 'Europe/Madrid';

interface LogOptions {
  readonly id?: string;
  readonly at?: string;
  readonly memberId?: string;
  readonly reactions?: readonly { emoji: ReactionEmoji; memberId: string }[];
  readonly canUndo?: boolean;
}

function log(options: LogOptions = {}): FeedLogRow {
  return {
    kind: 'log',
    id: options.id ?? 'log-1',
    occurredAt: new Date(options.at ?? '2026-09-20T10:00:00Z'),
    chore: { id: 'chore-1', name: 'chore.wash-dishes', iconKey: 'dishes' },
    member: { id: options.memberId ?? 'member-ana', name: 'Ana' },
    points: 10,
    passBonus: 0,
    source: 'app',
    reactions: options.reactions ?? [],
    canUndo: options.canUndo ?? false,
  };
}

function pass(id: string, at: string): FeedPassRow {
  return {
    kind: 'pass',
    id,
    occurredAt: new Date(at),
    chore: { id: 'chore-2', name: 'Sweep the porch', iconKey: 'broom' },
    member: { id: 'member-luis', name: 'Luis' },
    to: { id: 'member-mia', name: 'Mía' },
    cost: 20,
    taskId: 'task-9',
    dueOn: '2026-09-21',
  };
}

function page(items: readonly FeedRow[], nextCursor: string | null = null): FeedPageShape {
  return { items, nextCursor };
}

describe('feedRows', () => {
  it('has nothing to show before the first page arrives', () => {
    expect(feedRows(undefined)).toEqual([]);
  });

  it('reads the pages in the order they were asked for', () => {
    const rows = feedRows({
      pages: [page([log({ id: 'a' }), log({ id: 'b' })]), page([log({ id: 'c' })])],
    });
    expect(rows.map((row) => row.id)).toEqual(['a', 'b', 'c']);
  });

  it('never shows one entry twice when two pages overlap', () => {
    // A log written between the two requests shifts everything after the
    // cursor, so the second page can legitimately repeat an entry.
    const rows = feedRows({
      pages: [
        page([log({ id: 'a' }), log({ id: 'b' })]),
        page([log({ id: 'b' }), log({ id: 'c' })]),
      ],
    });
    expect(rows.map((row) => row.id)).toEqual(['a', 'b', 'c']);
  });
});

describe('groupFeedByDay', () => {
  it(`groups by the household day, not the reader's`, () => {
    // 23:30 UTC on the 19th is 01:30 on the 20th in Madrid.
    const groups = groupFeedByDay([log({ id: 'a', at: '2026-09-19T23:30:00Z' })], MADRID);
    expect(groups).toHaveLength(1);
    expect(groups[0]?.day).toBe('2026-09-20');
  });

  it('puts two instants that fall on the same household day together', () => {
    const groups = groupFeedByDay(
      [log({ id: 'a', at: '2026-09-20T20:00:00Z' }), log({ id: 'b', at: '2026-09-20T07:00:00Z' })],
      MADRID,
    );
    expect(groups).toHaveLength(1);
    expect(groups[0]?.rows.map((row) => row.id)).toEqual(['a', 'b']);
  });

  it('keeps the order the API sent, both of groups and of rows', () => {
    const groups = groupFeedByDay(
      [
        log({ id: 'a', at: '2026-09-20T10:00:00Z' }),
        pass('p', '2026-09-19T10:00:00Z'),
        log({ id: 'b', at: '2026-09-20T09:00:00Z' }),
      ],
      MADRID,
    );
    expect(groups.map((group) => group.day)).toEqual(['2026-09-20', '2026-09-19']);
    expect(groups[0]?.rows.map((row) => row.id)).toEqual(['a', 'b']);
    expect(groups[1]?.rows.map((row) => row.id)).toEqual(['p']);
  });

  it('groups passes the same way it groups logs', () => {
    const groups = groupFeedByDay([pass('p', '2026-09-18T12:00:00Z')], MADRID);
    expect(groups[0]?.day).toBe('2026-09-18');
    expect(groups[0]?.rows[0]?.kind).toBe('pass');
  });
});

describe('reactionSummaryOf', () => {
  it('finds no kudos on an entry nobody has thanked', () => {
    expect(reactionSummaryOf([], 'member-ana')).toEqual({ total: 0, mine: null, byEmoji: [] });
  });

  it(`counts each emoji and points out the reader's own`, () => {
    const summary = reactionSummaryOf(
      [
        { emoji: '💚', memberId: 'member-luis' },
        { emoji: '💚', memberId: 'member-ana' },
        { emoji: '🙌', memberId: 'member-mia' },
      ],
      'member-ana',
    );
    expect(summary.total).toBe(3);
    expect(summary.mine).toBe('💚');
    expect(summary.byEmoji).toEqual([
      { emoji: '💚', count: 2 },
      { emoji: '🙌', count: 1 },
    ]);
  });

  it('orders by the palette so the row does not jump when somebody joins in', () => {
    const summary = reactionSummaryOf(
      [
        { emoji: '🐈', memberId: 'member-luis' },
        { emoji: '🌿', memberId: 'member-mia' },
      ],
      null,
    );
    expect(summary.byEmoji.map((entry) => entry.emoji)).toEqual(['🌿', '🐈']);
  });

  it(`says nothing is the reader's when there is no reader`, () => {
    const summary = reactionSummaryOf([{ emoji: '✨', memberId: 'member-luis' }], null);
    expect(summary.mine).toBeNull();
  });
});

describe('applyReactionsToPages', () => {
  const reactions: readonly { emoji: ReactionEmoji; memberId: string }[] = [
    { emoji: '💚', memberId: 'member-ana' },
  ];

  it('replaces the reactions on the entry the answer belongs to', () => {
    const pages = { pages: [page([log({ id: 'a' }), log({ id: 'b' })])] };
    const next = applyReactionsToPages(pages, 'b', reactions);
    const rows = feedRows(next);
    expect(rows[0]?.kind === 'log' && rows[0].reactions).toEqual([]);
    expect(rows[1]?.kind === 'log' && rows[1].reactions).toEqual(reactions);
  });

  it('leaves the cache untouched, by identity, when the entry is not in it', () => {
    const pages = { pages: [page([log({ id: 'a' })])] };
    expect(applyReactionsToPages(pages, 'gone', reactions)).toBe(pages);
  });

  it('touches only the page the entry is on', () => {
    const first = page([log({ id: 'a' })]);
    const second = page([log({ id: 'b' })]);
    const next = applyReactionsToPages({ pages: [first, second] }, 'b', reactions);
    expect(next.pages[0]).toBe(first);
    expect(next.pages[1]).not.toBe(second);
  });

  it('never mistakes a pass for a log with the same id', () => {
    const pages = { pages: [page([pass('shared', '2026-09-20T10:00:00Z')])] };
    expect(applyReactionsToPages(pages, 'shared', reactions)).toBe(pages);
  });
});
