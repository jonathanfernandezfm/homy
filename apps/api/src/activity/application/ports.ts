import type {
  AvatarKey,
  IconKey,
  LocalDate,
  LogSource,
  MemberColor,
  ReactionEmoji,
} from '@homy/domain';

export interface ReactionRecord {
  readonly id: string;
  readonly logId: string;
  readonly memberId: string;
  readonly emoji: ReactionEmoji;
  readonly createdAt: Date;
}

export interface NewReaction {
  readonly id: string;
  readonly logId: string;
  readonly memberId: string;
  readonly emoji: ReactionEmoji;
  readonly createdAt: Date;
}

export interface ReactionRepository {
  insert(reaction: NewReaction): Promise<ReactionRecord>;
  /** One reaction per member per log — the unique index says so, and so does this. */
  findByLogAndMember(logId: string, memberId: string): Promise<ReactionRecord | null>;
  updateEmoji(id: string, emoji: ReactionEmoji): Promise<ReactionRecord | null>;
  deleteById(id: string): Promise<void>;
  listForLogs(logIds: readonly string[]): Promise<ReactionRecord[]>;
}

/**
 * Where a page of the feed starts. The feed merges two sources, so the cursor
 * is resolved to the instant and id it names rather than to a row offset.
 */
export interface FeedAnchor {
  readonly occurredAt: Date;
  readonly id: string;
}

export interface FeedQuery {
  readonly householdId: string;
  readonly limit: number;
  readonly before: FeedAnchor | null;
}

/** Everyone who has ever been in the household, so past logs still have a face. */
export interface FeedMember {
  readonly id: string;
  readonly name: string;
  readonly avatarKey: AvatarKey;
  readonly avatarColor: MemberColor;
  readonly leftAt: Date | null;
}

interface FeedChoreColumns {
  readonly choreId: string;
  readonly choreName: string;
  readonly choreIconKey: IconKey;
  readonly choreCatalogKey: string | null;
}

export interface FeedLogRow extends FeedChoreColumns {
  readonly id: string;
  /** When the chore was done, which is what the feed is sorted and grouped by. */
  readonly occurredAt: Date;
  /** When the row was written; the undo window runs from here. */
  readonly createdAt: Date;
  readonly memberId: string;
  readonly points: number;
  readonly passBonus: number;
  readonly source: LogSource;
}

export interface FeedPassRow extends FeedChoreColumns {
  /** The `points_entry` that paid for the pass: the only record of when it happened. */
  readonly id: string;
  readonly occurredAt: Date;
  readonly taskId: string;
  readonly dueOn: LocalDate;
  readonly cost: number;
  readonly fromMemberId: string;
  readonly toMemberId: string | null;
}

export interface FeedRepository {
  listMembers(householdId: string): Promise<FeedMember[]>;
  /** Active logs of the household, newest completion first. */
  listLogs(query: FeedQuery): Promise<FeedLogRow[]>;
  /**
   * Passes, read from the entry that paid for them, newest first. A pass whose
   * task is gone — its chore was deleted outright — has nothing left to show and
   * drops out; the points entry itself still stands in the ledger.
   */
  listPasses(query: FeedQuery): Promise<FeedPassRow[]>;
  /** Resolves a cursor id against either source; `null` when it names neither. */
  findAnchor(householdId: string, cursor: string): Promise<FeedAnchor | null>;
}
