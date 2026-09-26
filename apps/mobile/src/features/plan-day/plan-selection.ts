import { CHORE_AREAS, type ChoreArea } from '@homy/domain';

/**
 * "Plan your day", as data.
 *
 * The screen is a checklist of the household's chores and a choice of who they
 * are for. Everything with a rule in it — which chores are already in Today,
 * how the grid is sectioned, what is ticked, and who the plan goes to when the
 * reader has not said — is pure, so it lives here where it can be tested with
 * plain objects rather than behind a query.
 *
 * Only the fields this module reads are declared, so the real `chores.list`,
 * `tasks.list` and `households.members` rows can be handed over unchanged.
 */

export interface PlannableChoreRow {
  readonly chore: {
    readonly id: string;
    /** As stored: a catalog chore is `chore.<key>`, so the caller translates it. */
    readonly name: string;
    readonly iconKey: string;
    readonly area: ChoreArea;
  };
}

export interface OpenTaskRow {
  readonly chore: { readonly id: string };
}

/** The part of `tasks.list` that decides what "already in Today" means. */
export interface TodayGroupsShape {
  readonly overdue: readonly OpenTaskRow[];
  readonly today: readonly OpenTaskRow[];
}

export interface PlanChoreItem {
  readonly id: string;
  readonly name: string;
  readonly iconKey: string;
  /** Already due today or overdue: planning it only hands it to someone. */
  readonly inToday: boolean;
  /** Position in the whole list, so tile tints alternate across sections. */
  readonly tintIndex: number;
}

export interface PlanChoreGroup {
  readonly area: ChoreArea;
  readonly chores: readonly PlanChoreItem[];
}

/**
 * The chores that Home already shows under Today: the ones whose open task is
 * overdue or due today. `tasks.list` has done the calendar arithmetic in the
 * household's timezone, so this is only a union of two of its groups.
 */
export function choresInToday(groups: TodayGroupsShape | undefined): ReadonlySet<string> {
  if (groups === undefined) return new Set();
  return new Set([...groups.overdue, ...groups.today].map((row) => row.chore.id));
}

/**
 * The household's chores sectioned by area, in the domain's area order, with
 * empty areas dropped. Within an area the list's own order is kept — favourites
 * first, then the order the house arranged — which is the order Home's grid
 * uses, so a chore is found where the reader expects it.
 */
export function groupChoresByArea(
  rows: readonly PlannableChoreRow[],
  inToday: ReadonlySet<string>,
): readonly PlanChoreGroup[] {
  const toItem = (row: PlannableChoreRow): PlanChoreItem => ({
    id: row.chore.id,
    name: row.chore.name,
    iconKey: row.chore.iconKey,
    inToday: inToday.has(row.chore.id),
    tintIndex: rows.indexOf(row),
  });
  return CHORE_AREAS.map((area) => ({
    area,
    chores: rows.filter((row) => row.chore.area === area).map(toItem),
  })).filter((group) => group.chores.length > 0);
}

/**
 * Adds or removes one chore, keeping the result in list order.
 *
 * The order is the order `tasks.planDay` receives, and a selection that follows
 * the sequence somebody happened to tap in would make the same plan look
 * different twice. Ids no longer in the list — a chore somebody archived while
 * this screen was open — fall out on the way.
 */
export function toggleChore(
  selected: readonly string[],
  choreId: string,
  orderedIds: readonly string[],
): readonly string[] {
  const next = new Set(selected);
  if (next.has(choreId)) next.delete(choreId);
  else next.add(choreId);
  return keepListed(next, orderedIds);
}

/**
 * The selection as it can actually be sent: in list order, with anything that
 * has since left the list dropped. The count on the button is this, not the raw
 * selection, so it never promises a chore that is no longer there.
 */
export function plannableSelection(
  selected: readonly string[],
  orderedIds: readonly string[],
): readonly string[] {
  return keepListed(new Set(selected), orderedIds);
}

function keepListed(chosen: ReadonlySet<string>, orderedIds: readonly string[]): readonly string[] {
  return orderedIds.filter((id) => chosen.has(id));
}

export interface PlanMember {
  readonly id: string;
  readonly name: string;
}

export interface AssigneeOption {
  readonly id: string;
  readonly name: string;
  readonly isSelf: boolean;
}

/**
 * Who a plan can be for: every active member, the reader first — planning your
 * own day is the ordinary case — and everybody else in the order the household
 * lists them.
 */
export function assigneeOptions(
  members: readonly PlanMember[],
  selfId: string | null,
): readonly AssigneeOption[] {
  const self = members.filter((member) => member.id === selfId);
  const others = members.filter((member) => member.id !== selfId);
  return [...self, ...others].map((member) => ({
    id: member.id,
    name: member.name,
    isSelf: member.id === selfId,
  }));
}

/**
 * The member the plan goes to.
 *
 * What the reader picked, while that person is still in the house; otherwise
 * the reader themselves; otherwise — the reader's own membership not listed yet
 * — nobody, which keeps the button disabled rather than guessing a stranger.
 */
export function resolveAssignee(
  chosenId: string | null,
  members: readonly PlanMember[],
  selfId: string | null,
): string | null {
  const listed = (id: string | null): id is string =>
    id !== null && members.some((member) => member.id === id);
  if (listed(chosenId)) return chosenId;
  if (listed(selfId)) return selfId;
  return null;
}
