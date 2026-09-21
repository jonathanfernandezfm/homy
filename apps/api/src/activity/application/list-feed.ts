import type {
  AvatarKey,
  IconKey,
  LocalDate,
  LogSource,
  MemberColor,
  ReactionEmoji,
} from '@hofy/domain';
import { canUndo } from '@hofy/domain';
import type { AppDeps } from '../../platform/deps.js';
import type { FeedAnchor, FeedLogRow, FeedMember, FeedPassRow, ReactionRecord } from './ports.js';

/** One screenful; the client asks for the next one with `nextCursor`. */
export const FEED_PAGE_SIZE = 30;

export interface FeedPerson {
  readonly id: string;
  readonly name: string;
  readonly avatarKey: AvatarKey;
  readonly avatarColor: MemberColor;
}

export interface FeedChore {
  readonly id: string;
  readonly name: string;
  readonly iconKey: IconKey;
  /** Set for catalog chores, whose `name` is the translation key (spec §3.1). */
  readonly catalogKey: string | null;
}

export interface FeedReaction {
  readonly emoji: ReactionEmoji;
  readonly memberId: string;
}

export interface FeedLogItem {
  readonly kind: 'log';
  readonly id: string;
  readonly occurredAt: Date;
  readonly chore: FeedChore;
  readonly member: FeedPerson;
  readonly points: number;
  readonly passBonus: number;
  readonly source: LogSource;
  readonly reactions: readonly FeedReaction[];
  /** Whether the caller — not the logger — may still undo it. */
  readonly canUndo: boolean;
}

export interface FeedPassItem {
  readonly kind: 'pass';
  readonly id: string;
  readonly occurredAt: Date;
  readonly chore: FeedChore;
  /** Who paid to hand the task on. */
  readonly member: FeedPerson;
  readonly to: FeedPerson | null;
  readonly cost: number;
  readonly taskId: string;
  readonly dueOn: LocalDate;
}

export type FeedItem = FeedLogItem | FeedPassItem;

export interface FeedPage {
  readonly items: readonly FeedItem[];
  readonly nextCursor: string | null;
}

export interface ListFeedInput {
  readonly householdId: string;
  /** The caller's membership, so `canUndo` is answered for them. */
  readonly memberId: string;
  readonly cursor?: string | null;
  readonly limit?: number;
}

/** Feed order: newest first, id breaking ties inside one instant. */
function newestFirst(a: { occurredAt: Date; id: string }, b: { occurredAt: Date; id: string }) {
  const byTime = b.occurredAt.getTime() - a.occurredAt.getTime();
  if (byTime !== 0) return byTime;
  return a.id < b.id ? 1 : -1;
}

const UNKNOWN_PERSON: Omit<FeedPerson, 'id'> = {
  name: '—',
  avatarKey: 'cat',
  avatarColor: '#6E8740',
};

function personOf(members: Map<string, FeedMember>, id: string | null): FeedPerson | null {
  if (id === null) return null;
  const member = members.get(id);
  // A membership deleted outright takes its name with it; the entry still stands.
  if (member === undefined) return { id, ...UNKNOWN_PERSON };
  return {
    id: member.id,
    name: member.name,
    avatarKey: member.avatarKey,
    avatarColor: member.avatarColor,
  };
}

function choreOf(row: FeedLogRow | FeedPassRow): FeedChore {
  return {
    id: row.choreId,
    name: row.choreName,
    iconKey: row.choreIconKey,
    catalogKey: row.choreCatalogKey,
  };
}

/**
 * The household's activity, newest first: every chore anyone logged plus every
 * task anyone paid to hand on.
 *
 * The two come from different tables, so a page is built by asking each source
 * for the newest `limit` entries older than the cursor and merging them. Taking
 * `limit` from a merge of the two newest `limit` runs is exactly the newest
 * `limit` overall, whichever source they came from.
 */
export async function listFeed(deps: AppDeps, input: ListFeedInput): Promise<FeedPage> {
  const { repos } = deps;
  const limit = input.limit ?? FEED_PAGE_SIZE;

  let before: FeedAnchor | null = null;
  if (input.cursor != null) {
    before = await repos.feed.findAnchor(input.householdId, input.cursor);
    // A cursor that names nothing in this household is an empty page, never the
    // first page again: silently restarting would loop the client forever.
    if (before === null) return { items: [], nextCursor: null };
  }

  const query = { householdId: input.householdId, limit, before };
  const [logs, passes, members] = await Promise.all([
    repos.feed.listLogs(query),
    repos.feed.listPasses(query),
    repos.feed.listMembers(input.householdId),
  ]);

  const memberById = new Map(members.map((member) => [member.id, member]));
  // Tagged as they are merged rather than told apart by their columns later: the
  // two sources are different tables, and nothing should depend on them staying
  // different shapes.
  const page = [
    ...logs.map((row) => ({ kind: 'log' as const, row })),
    ...passes.map((row) => ({ kind: 'pass' as const, row })),
  ]
    .sort((a, b) => newestFirst(a.row, b.row))
    .slice(0, limit);

  const logIds = page.flatMap((entry) => (entry.kind === 'log' ? [entry.row.id] : []));
  const reactions = await repos.reactions.listForLogs(logIds);
  const reactionsByLog = new Map<string, ReactionRecord[]>();
  for (const entry of reactions) {
    const bucket = reactionsByLog.get(entry.logId) ?? [];
    bucket.push(entry);
    reactionsByLog.set(entry.logId, bucket);
  }

  const now = deps.clock.now();
  const items: FeedItem[] = page.map((entry) => {
    if (entry.kind === 'pass') {
      const row = entry.row;
      return {
        kind: 'pass',
        id: row.id,
        occurredAt: row.occurredAt,
        chore: choreOf(row),
        member: personOf(memberById, row.fromMemberId) ?? {
          id: row.fromMemberId,
          ...UNKNOWN_PERSON,
        },
        to: personOf(memberById, row.toMemberId),
        cost: row.cost,
        taskId: row.taskId,
        dueOn: row.dueOn,
      };
    }

    const row = entry.row;
    return {
      kind: 'log',
      id: row.id,
      occurredAt: row.occurredAt,
      chore: choreOf(row),
      member: personOf(memberById, row.memberId) ?? { id: row.memberId, ...UNKNOWN_PERSON },
      points: row.points,
      passBonus: row.passBonus,
      source: row.source,
      reactions: (reactionsByLog.get(row.id) ?? []).map((entry) => ({
        emoji: entry.emoji,
        memberId: entry.memberId,
      })),
      canUndo: canUndo({
        log: { memberId: row.memberId, doneAt: row.occurredAt, createdAt: row.createdAt },
        memberId: input.memberId,
        now,
      }).ok,
    };
  });

  const last = items.at(-1);
  return {
    items,
    nextCursor: items.length < limit || last === undefined ? null : last.id,
  };
}
