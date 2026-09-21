import { isRemindable, localTimeOf, reminderTone, toLocalDate } from '@hofy/domain';
import { deliverNotifications } from '../../notifications/application/deliver.js';
import type { Recipient } from '../../notifications/application/ports.js';
import type { AppDeps } from '../../platform/deps.js';
import { materializeNextTask } from './materialize-next-task.js';
import type { ReminderCandidate } from './ports.js';

export interface SchedulerTickResult {
  /** Chores the safety net put back on the calendar. */
  readonly materializedChoreIds: readonly string[];
  /** Tasks this tick claimed today's reminder for. */
  readonly remindedTaskIds: readonly string[];
}

/**
 * The safety net under task materialisation.
 *
 * Every repeating chore is supposed to have exactly one open task, created by
 * whatever last touched it. If one ever goes missing — a crash between two
 * writes, a hand-edited row — the chore would silently stop appearing on
 * anybody's list. This puts it back, through the one function allowed to create
 * a task, under the chore's own lock so a log landing at the same moment queues
 * up behind it rather than producing a second open task.
 *
 * Missed occurrences do not pile up (spec §3.1), so the restored task is due
 * from today rather than from whenever the chore was last done.
 */
async function materializeMissing(deps: AppDeps): Promise<string[]> {
  const candidates = await deps.repos.chores.listRecurringWithoutOpenTask();
  const materialized: string[] = [];

  for (const candidate of candidates) {
    const created = await deps.transaction(async (repos) => {
      const chore = await repos.chores.lockById(candidate.id);
      if (chore === null || chore.archivedAt !== null || chore.recurrence === null) return false;
      // Read again under the lock: another tick, or a log, may have made one.
      if ((await repos.tasks.findOpenByChore(chore.id)) !== null) return false;
      return (await materializeNextTask(deps, repos, chore)) !== null;
    });
    if (created) materialized.push(candidate.id);
  }

  return materialized;
}

/**
 * Who hears about a task that is still waiting: the member it belongs to, or
 * everybody when it belongs to nobody (spec §3.1). An assignee who has since
 * left the household is nobody, so the task falls back to everybody rather than
 * nudging a phone that is no longer part of this home.
 */
function recipientsFor(
  candidate: ReminderCandidate,
  active: readonly Recipient[],
): readonly Recipient[] {
  const assignee =
    candidate.assigneeId === null
      ? undefined
      : active.find((member) => member.memberId === candidate.assigneeId);
  const audience = assignee === undefined ? active : [assignee];
  return audience.filter((member) => member.notifyReminders);
}

async function sendReminders(deps: AppDeps, now: Date): Promise<string[]> {
  const candidates = await deps.repos.tasks.listOpenForReminders();
  const activeByHousehold = new Map<string, readonly Recipient[]>();
  const reminded: string[] = [];

  for (const candidate of candidates) {
    // Every date and time in this decision is the household's own, which is the
    // whole reason the zone travels with the row.
    const today = toLocalDate(now, candidate.timezone);
    const remindable = isRemindable({
      dueOn: candidate.dueOn,
      lastRemindedOn: candidate.lastRemindedOn,
      today,
      localTime: localTimeOf(now, candidate.timezone),
      reminderTime: candidate.reminderTime,
    });
    if (!remindable) continue;

    // Claimed before it is sent: whichever tick wins the update is the one that
    // notifies, and the loser moves on rather than sending a second copy.
    if (!(await deps.repos.tasks.claimReminder(candidate.taskId, today))) continue;
    reminded.push(candidate.taskId);

    let active = activeByHousehold.get(candidate.householdId);
    if (active === undefined) {
      active = await deps.repos.recipients.listActive(candidate.householdId);
      activeByHousehold.set(candidate.householdId, active);
    }

    await deliverNotifications(deps, recipientsFor(candidate, active), () => ({
      kind: 'reminder',
      householdId: candidate.householdId,
      choreId: candidate.choreId,
      taskId: candidate.taskId,
      chore: { name: candidate.choreName, catalogKey: candidate.choreCatalogKey },
      tone: reminderTone(candidate.dueOn, today),
    }));
  }

  return reminded;
}

/**
 * One pass of the scheduler: put back any task that went missing, then nudge
 * whoever a waiting task belongs to.
 *
 * The reminder pass takes `now` rather than reading the clock per task, so a
 * tick that runs across a local midnight decides every task at the same instant
 * instead of reminding one for today and claiming the next one for tomorrow.
 */
export async function runSchedulerTick(
  deps: AppDeps,
  now: Date = deps.clock.now(),
): Promise<SchedulerTickResult> {
  return {
    materializedChoreIds: await materializeMissing(deps),
    remindedTaskIds: await sendReminders(deps, now),
  };
}
