import { compareLocalDate, diffDays, type LocalDate } from '@homy/domain';

/**
 * How the Home screen reads the household's open tasks.
 *
 * The API already splits them into overdue / today / upcoming (`tasks.list`),
 * which is a *calendar* answer. Home needs a *social* one: what is waiting for
 * me, what is waiting for somebody else, and how gently to say that something
 * slipped. That reshaping is pure, so it lives here rather than in the
 * container — a wrong order or a task filed under the wrong person is the kind
 * of mistake nobody notices in a screenshot.
 *
 * Only the fields this module actually reads are declared, so the real
 * `tasks.list` rows can be handed over unchanged while the tests stay small.
 */

export interface TaskGroupRow {
  readonly task: {
    readonly id: string;
    readonly dueOn: LocalDate;
    readonly assigneeId: string | null;
  };
  readonly chore: {
    readonly id: string;
    /** As stored: a catalog chore is `chore.<key>`, so the view translates it. */
    readonly name: string;
    readonly iconKey: string;
    readonly points: number;
  };
  readonly assignee: { readonly id: string; readonly name: string } | null;
}

export interface TaskGroupsShape {
  readonly overdue: readonly TaskGroupRow[];
  readonly today: readonly TaskGroupRow[];
  readonly upcoming: readonly TaskGroupRow[];
}

/** Whether a task slipped, or is simply due now. */
export type TodayDue = 'overdue' | 'today';

export interface TodayItem {
  readonly taskId: string;
  readonly choreId: string;
  readonly choreName: string;
  readonly iconKey: string;
  readonly points: number;
  readonly due: TodayDue;
  readonly dueOn: LocalDate;
  /** How many days ago it was due; `0` when it is due today. */
  readonly daysLate: number;
  /** `null` when the chore is open to anyone. */
  readonly assigneeName: string | null;
  /** Mine, or open to anyone — either way, it is waiting for me. */
  readonly mine: boolean;
}

export interface TodayList {
  /** Assigned to me, or to nobody in particular. */
  readonly mine: readonly TodayItem[];
  /** Somebody else's turn. Shown, because a household is not a private list. */
  readonly others: readonly TodayItem[];
  readonly overdueCount: number;
  readonly isEmpty: boolean;
}

export interface BuildTodayListInput {
  readonly groups: TaskGroupsShape;
  /** The caller's membership id, or `null` while it is still unknown. */
  readonly memberId: string | null;
  /** Today in the household's timezone, which is what `dueOn` is measured in. */
  readonly today: LocalDate;
  /**
   * Tasks to leave out because a log for them is in flight (`log-attempt.ts`).
   * Passing them here rather than filtering afterwards keeps `overdueCount`
   * honest about what is actually on screen.
   */
  readonly hiddenTaskIds?: readonly string[];
}

/**
 * Oldest first, then alphabetically by the stored chore name.
 *
 * The name is a tie-breaker rather than a sort key: it is compared as stored, so
 * the order does not change under the reader's language — a list that reshuffles
 * when somebody switches to Spanish reads like a bug even though both orders are
 * defensible.
 */
function byDueThenName(a: TodayItem, b: TodayItem): number {
  const due = compareLocalDate(a.dueOn, b.dueOn);
  if (due !== 0) return due;
  if (a.choreName < b.choreName) return -1;
  if (a.choreName > b.choreName) return 1;
  return 0;
}

function toItem(row: TaskGroupRow, due: TodayDue, input: BuildTodayListInput): TodayItem {
  const assigneeId = row.task.assigneeId;
  const unassigned = assigneeId === null;
  return {
    taskId: row.task.id,
    choreId: row.chore.id,
    choreName: row.chore.name,
    iconKey: row.chore.iconKey,
    points: row.chore.points,
    due,
    dueOn: row.task.dueOn,
    // Never negative: an "overdue" row whose date is in the future would mean
    // the API and this screen disagree about the day, and pretending it is
    // three days late would be worse than calling it due today.
    daysLate: Math.max(0, diffDays(row.task.dueOn, input.today)),
    assigneeName: unassigned ? null : (row.assignee?.name ?? null),
    mine: unassigned || assigneeId === input.memberId,
  };
}

/**
 * The two lists Home draws, and the one number its header needs.
 *
 * Upcoming tasks are deliberately dropped: "Today" that shows next Tuesday is a
 * calendar, and the point of this screen is the short answer. Nothing is lost —
 * the chore is still one tap away in the quick-log grid below.
 */
export function buildTodayList(input: BuildTodayListInput): TodayList {
  const hidden = new Set(input.hiddenTaskIds ?? []);
  const items: TodayItem[] = [];

  for (const row of input.groups.overdue) {
    if (!hidden.has(row.task.id)) items.push(toItem(row, 'overdue', input));
  }
  for (const row of input.groups.today) {
    if (!hidden.has(row.task.id)) items.push(toItem(row, 'today', input));
  }

  const mine = items.filter((item) => item.mine).sort(byDueThenName);
  const others = items.filter((item) => !item.mine).sort(byDueThenName);

  return {
    mine,
    others,
    overdueCount: items.filter((item) => item.due === 'overdue').length,
    isEmpty: items.length === 0,
  };
}
