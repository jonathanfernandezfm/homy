import type {
  Assignment,
  ChoreArea,
  IconKey,
  LocalDate,
  LocalTime,
  Recurrence,
} from '@hofy/domain';
import type { ChoreSeeder } from '../../households/application/ports.js';

export interface ChoreRecord {
  readonly id: string;
  readonly householdId: string;
  readonly name: string;
  readonly iconKey: IconKey;
  readonly area: ChoreArea;
  readonly points: number;
  readonly qrToken: string;
  readonly recurrence: Recurrence | null;
  readonly assignment: Assignment;
  readonly rotationCursor: number;
  readonly rotationAnchor: LocalDate | null;
  readonly reminderTime: LocalTime | null;
  readonly isFavorite: boolean;
  readonly sortOrder: number;
  readonly archivedAt: Date | null;
  readonly catalogKey: string | null;
  readonly createdAt: Date;
}

export interface NewChore {
  readonly id: string;
  readonly householdId: string;
  readonly name: string;
  readonly iconKey: IconKey;
  readonly area: ChoreArea;
  readonly points: number;
  readonly qrToken: string;
  readonly recurrence: Recurrence | null;
  readonly assignment: Assignment;
  readonly reminderTime: LocalTime | null;
  readonly sortOrder: number;
}

export interface ChorePatch {
  readonly name?: string;
  readonly iconKey?: IconKey;
  readonly area?: ChoreArea;
  readonly points?: number;
  readonly recurrence?: Recurrence | null;
  readonly assignment?: Assignment;
  readonly rotationCursor?: number;
  readonly rotationAnchor?: LocalDate | null;
  readonly reminderTime?: LocalTime | null;
  readonly isFavorite?: boolean;
  readonly sortOrder?: number;
  readonly archivedAt?: Date | null;
}

/** Also seeds the starter catalog, which is how a household gets its first chores. */
export interface ChoreRepository extends ChoreSeeder {
  insert(chore: NewChore): Promise<ChoreRecord>;
  findById(id: string): Promise<ChoreRecord | null>;
  /**
   * Reads the chore and holds its row until the transaction ends. Everything
   * that decides what the chore's one open task should be — logging it, undoing
   * a log, editing it — takes this first, so those decisions never overlap.
   */
  lockById(id: string): Promise<ChoreRecord | null>;
  /** The chore behind a printed sticker; archived chores still resolve. */
  findByQrToken(qrToken: string): Promise<ChoreRecord | null>;
  /** Active chores, favorites first, then the household's own order. */
  listActive(householdId: string): Promise<ChoreRecord[]>;
  /**
   * Retired chores, most recently retired first — the "archived" section of the
   * manage-chores screen, where a chore is brought back from.
   */
  listArchived(householdId: string): Promise<ChoreRecord[]>;
  /**
   * Every repeating chore in every household that has no open task — the
   * scheduler's safety net. Deliberately not scoped to a household: one tick
   * covers the whole deployment.
   */
  listRecurringWithoutOpenTask(): Promise<ChoreRecord[]>;
  update(id: string, patch: ChorePatch): Promise<ChoreRecord | null>;
  /** Highest `sortOrder` in use, so a new chore lands at the end of the grid. */
  maxSortOrder(householdId: string): Promise<number>;
}
