import type { AvatarKey, ChoreArea, IconKey, LocalDate } from '@homy/domain';
import {
  compareLocalDate,
  evaluatePass,
  type MemberColor,
  passCost,
  toLocalDate,
} from '@homy/domain';
import type { MemberProfile } from '../../households/application/ports.js';
import type { AppDeps } from '../../platform/deps.js';
import { notFound } from '../../platform/errors.js';
import type { TaskRecord } from './ports.js';

export interface TaskMember {
  readonly id: string;
  readonly name: string;
  readonly avatarKey: AvatarKey;
  readonly avatarColor: MemberColor;
}

export interface TaskChore {
  readonly id: string;
  readonly name: string;
  readonly iconKey: IconKey;
  readonly area: ChoreArea;
  readonly points: number;
}

export interface TaskView {
  readonly task: TaskRecord;
  readonly chore: TaskChore;
  readonly assignee: TaskMember | null;
  /** Set when this task was handed over, so the receiver knows who owes them. */
  readonly passedFrom: TaskMember | null;
  /** Whether the caller — not the assignee — may pass it right now. */
  readonly canPass: boolean;
  /** What passing it would cost the caller. */
  readonly passCost: number;
}

export interface TaskGroups {
  readonly overdue: readonly TaskView[];
  readonly today: readonly TaskView[];
  readonly upcoming: readonly TaskView[];
}

export interface ListTasksInput {
  readonly householdId: string;
  /** The caller's membership, for `canPass`. */
  readonly memberId: string;
}

function memberOf(profiles: Map<string, MemberProfile>, id: string | null): TaskMember | null {
  const profile = id === null ? undefined : profiles.get(id);
  if (profile === undefined) return null;
  return {
    id: profile.id,
    name: profile.name,
    avatarKey: profile.avatarKey,
    avatarColor: profile.avatarColor,
  };
}

/**
 * The household's open tasks, split the way the Today screen reads them.
 * Missed occurrences never pile up, so an overdue task is simply one whose due
 * date has passed in the household's timezone.
 */
export async function listTasks(deps: AppDeps, input: ListTasksInput): Promise<TaskGroups> {
  const { repos } = deps;
  const household = await repos.households.findById(input.householdId);
  if (household === null) throw notFound('household_not_found');

  const today: LocalDate = toLocalDate(deps.clock.now(), household.timezone);
  const tasks = await repos.tasks.listOpen(input.householdId);
  const chores = await repos.chores.listActive(input.householdId);
  const profiles = await repos.members.listProfiles(input.householdId);

  const choreById = new Map(chores.map((chore) => [chore.id, chore]));
  const profileById = new Map(profiles.map((profile) => [profile.id, profile]));
  const activeMemberIds = profiles.map((profile) => profile.id);
  const passerBalance = profileById.get(input.memberId)?.points ?? 0;

  const groups: { overdue: TaskView[]; today: TaskView[]; upcoming: TaskView[] } = {
    overdue: [],
    today: [],
    upcoming: [],
  };

  for (const task of tasks) {
    const chore = choreById.get(task.choreId);
    if (chore === undefined) continue;

    const evaluation = evaluatePass({
      task,
      chore,
      passerMemberId: input.memberId,
      passerBalance,
      activeMemberIds,
    });

    const view: TaskView = {
      task,
      chore: {
        id: chore.id,
        name: chore.name,
        iconKey: chore.iconKey,
        area: chore.area,
        points: chore.points,
      },
      assignee: memberOf(profileById, task.assigneeId),
      passedFrom: memberOf(profileById, task.passedFromId),
      canPass: evaluation.ok,
      passCost: passCost(chore.points),
    };

    const order = compareLocalDate(task.dueOn, today);
    if (order < 0) groups.overdue.push(view);
    else if (order === 0) groups.today.push(view);
    else groups.upcoming.push(view);
  }

  return groups;
}
