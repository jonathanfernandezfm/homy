import {
  type LocalDate,
  type LogSource,
  REACTION_EMOJIS,
  type ReactionEmoji,
  toLocalDate,
} from '@homy/domain';

/**
 * The household's activity, as the screen reads it.
 *
 * The API merges two tables into one stream (`activity.feed`): a chore somebody
 * logged, and a task somebody paid to hand on. Everything below works on that
 * stream and nothing else — no queries, no `t`, no components — because the two
 * things worth getting exactly right here are both quietly easy to get wrong:
 * which *day* an entry belongs to, and what a page of a paginated list actually
 * contains once the cursor has moved.
 *
 * The row shapes are declared structurally rather than imported from the API,
 * the way `today-tasks.ts` declares its task rows. That keeps this module
 * testable with plain objects while TypeScript still checks the real answer
 * against it where the container hands it over.
 */

export interface FeedPersonRow {
  readonly id: string;
  readonly name: string;
}

export interface FeedChoreRow {
  readonly id: string;
  /** As stored (`chore.<catalogKey>` for a catalog chore); the view translates. */
  readonly name: string;
  readonly iconKey: string;
}

export interface FeedReactionRow {
  readonly emoji: ReactionEmoji;
  readonly memberId: string;
}

export interface FeedLogRow {
  readonly kind: 'log';
  readonly id: string;
  readonly occurredAt: Date;
  readonly chore: FeedChoreRow;
  readonly member: FeedPersonRow;
  readonly points: number;
  readonly passBonus: number;
  readonly source: LogSource;
  readonly reactions: readonly FeedReactionRow[];
  /** Whether the *reader* may still undo it (the API answers for them). */
  readonly canUndo: boolean;
}

export interface FeedPassRow {
  readonly kind: 'pass';
  readonly id: string;
  readonly occurredAt: Date;
  readonly chore: FeedChoreRow;
  /** Who paid to hand the task on. */
  readonly member: FeedPersonRow;
  readonly to: FeedPersonRow | null;
  readonly cost: number;
  readonly taskId: string;
  readonly dueOn: string;
}

export type FeedRow = FeedLogRow | FeedPassRow;

export interface FeedPageShape {
  readonly items: readonly FeedRow[];
  readonly nextCursor: string | null;
}

export interface FeedPagesShape {
  readonly pages: readonly FeedPageShape[];
}

/**
 * Every row across every page that has been asked for, oldest page last.
 *
 * Deduplicated by id, keeping the *first* copy. Two pages can genuinely overlap:
 * the cursor names an entry, and anything written between one page and the next
 * shifts what follows it. Rendering the same log twice would also give it two
 * kudos bars that disagree with each other.
 */
export function feedRows(pages: FeedPagesShape | undefined): readonly FeedRow[] {
  if (pages === undefined) return [];
  const seen = new Set<string>();
  const rows: FeedRow[] = [];
  for (const page of pages.pages) {
    for (const row of page.items) {
      if (seen.has(row.id)) continue;
      seen.add(row.id);
      rows.push(row);
    }
  }
  return rows;
}

export interface FeedDayGroup {
  readonly day: LocalDate;
  readonly rows: readonly FeedRow[];
}

/**
 * The stream cut into days, in the household's own timezone.
 *
 * A log at half past midnight in Madrid belongs to the Madrid day it happened
 * on, whichever country the reader is in — the same rule the rest of the app
 * follows for `dueOn` (spec §3.1, `lib/local-today.ts`).
 *
 * Groups appear in the order their first row does, and rows keep the order the
 * API sent them in. Nothing is re-sorted: the feed's order is the server's
 * decision, and a client that re-sorted would disagree with the cursor.
 */
export function groupFeedByDay(
  rows: readonly FeedRow[],
  timezone: string,
): readonly FeedDayGroup[] {
  const groups: { day: LocalDate; rows: FeedRow[] }[] = [];
  const byDay = new Map<string, FeedRow[]>();

  for (const row of rows) {
    const day = toLocalDate(row.occurredAt, timezone);
    const bucket = byDay.get(day);
    if (bucket === undefined) {
      const fresh: FeedRow[] = [row];
      byDay.set(day, fresh);
      groups.push({ day, rows: fresh });
    } else {
      bucket.push(row);
    }
  }

  return groups;
}

export interface EmojiCount {
  readonly emoji: ReactionEmoji;
  readonly count: number;
}

export interface ReactionSummary {
  readonly total: number;
  /** The reader's own kudos on this entry, if they left one. */
  readonly mine: ReactionEmoji | null;
  /** Only the emoji anybody actually used, in the palette's own order. */
  readonly byEmoji: readonly EmojiCount[];
}

/**
 * What the kudos bar under an entry shows: how many thanks, which ones, and
 * whether one of them is the reader's.
 *
 * Ordered by the palette rather than by count, so a second person's thanks does
 * not make the row jump about under a finger that is still on it.
 */
export function reactionSummaryOf(
  reactions: readonly FeedReactionRow[],
  memberId: string | null,
): ReactionSummary {
  const counts = new Map<ReactionEmoji, number>();
  let mine: ReactionEmoji | null = null;

  for (const reaction of reactions) {
    counts.set(reaction.emoji, (counts.get(reaction.emoji) ?? 0) + 1);
    if (memberId !== null && reaction.memberId === memberId) mine = reaction.emoji;
  }

  const byEmoji: EmojiCount[] = [];
  for (const emoji of REACTION_EMOJIS) {
    const count = counts.get(emoji);
    if (count !== undefined && count > 0) byEmoji.push({ emoji, count });
  }

  return { total: reactions.length, mine, byEmoji };
}

/**
 * Puts the authoritative reactions the `react` mutation answered with back into
 * the cached pages.
 *
 * Patched rather than refetched on purpose: the feed is an infinite query, and
 * invalidating it re-fetches *every* page that has been scrolled through — a
 * lot of work for one emoji, and a visible jump if a new entry landed meanwhile.
 *
 * Returns the pages unchanged, by identity, when the log is not in them, so a
 * kudos on an entry that has since scrolled out of the cache cannot make React
 * Query believe the list changed.
 */
export function applyReactionsToPages<TPages extends FeedPagesShape>(
  pages: TPages,
  logId: string,
  reactions: readonly FeedReactionRow[],
): TPages {
  let touched = false;

  const next = pages.pages.map((page) => {
    if (!page.items.some((row) => row.kind === 'log' && row.id === logId)) return page;
    touched = true;
    return {
      ...page,
      items: page.items.map((row) =>
        row.kind === 'log' && row.id === logId ? { ...row, reactions } : row,
      ),
    };
  });

  return touched ? { ...pages, pages: next } : pages;
}
