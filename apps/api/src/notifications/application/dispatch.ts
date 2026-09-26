import { shouldNudge } from '@homy/domain';
import type { AppDeps } from '../../platform/deps.js';
import type {
  ChoreLoggedEvent,
  DayPlannedEvent,
  DomainEvent,
  EventHandler,
  ReactionAddedEvent,
  TaskPassedEvent,
} from '../../platform/events.js';
import { deliverNotifications } from './deliver.js';
import type { ChoreName, NotificationPrefs, Recipient } from './ports.js';

/** Which switch each kind answers to; a pass answers to none (spec §5). */
type PrefKey = keyof NotificationPrefs;

/**
 * Looks the chore up once per event. Only its name and catalog key matter: the
 * composer needs both to decide whether to translate it.
 */
async function choreNameOf(deps: AppDeps, choreId: string): Promise<ChoreName | null> {
  const chore = await deps.repos.chores.findById(choreId);
  if (chore === null) return null;
  return { name: chore.name, catalogKey: chore.catalogKey };
}

function wants(recipient: Recipient, pref: PrefKey | null): boolean {
  return pref === null || recipient[pref];
}

/**
 * A chore was logged. Everybody else in the household hears about it. A
 * logger on a run additionally earns each recipient a nudge instead of the
 * plain notification, but only for a recipient whose fairness switch is on;
 * one whose fairness switch is off still hears the plain activity notice as
 * long as that switch is on, so nudging never leaves them with nothing
 * (spec §5). Either way, a recipient hears about one log exactly once.
 */
async function onChoreLogged(deps: AppDeps, event: ChoreLoggedEvent): Promise<void> {
  const [chore, household, members] = await Promise.all([
    choreNameOf(deps, event.choreId),
    deps.repos.households.findById(event.householdId),
    deps.repos.recipients.listActive(event.householdId),
  ]);
  if (chore === null || household === null) return;

  const actor = members.find((member) => member.memberId === event.memberId);
  const nudging = shouldNudge({
    streakLength: event.streakLength,
    threshold: household.streakThreshold,
    memberCount: members.length,
  });
  const others = members.filter(
    (member) =>
      member.memberId !== event.memberId &&
      (nudging
        ? member.notifyFairness || wants(member, 'notifyActivity')
        : wants(member, 'notifyActivity')),
  );

  const actorName = actor?.name ?? '';
  await deliverNotifications(deps, others, (recipient) =>
    nudging && recipient.notifyFairness
      ? {
          kind: 'streak_nudge',
          householdId: event.householdId,
          choreId: event.choreId,
          logId: event.logId,
          chore,
          actorName,
          streakLength: event.streakLength,
        }
      : {
          kind: 'activity',
          householdId: event.householdId,
          choreId: event.choreId,
          logId: event.logId,
          chore,
          actorName,
          points: event.points + event.passBonus,
        },
  );
}

/** A task changed hands. The member it landed on is told, switches or not. */
async function onTaskPassed(deps: AppDeps, event: TaskPassedEvent): Promise<void> {
  const [chore, members] = await Promise.all([
    choreNameOf(deps, event.choreId),
    deps.repos.recipients.listActive(event.householdId),
  ]);
  if (chore === null) return;

  const receiver = members.find((member) => member.memberId === event.toMemberId);
  if (receiver === undefined) return;
  const passer = members.find((member) => member.memberId === event.fromMemberId);

  await deliverNotifications(deps, [receiver], () => ({
    kind: 'pass',
    householdId: event.householdId,
    choreId: event.choreId,
    taskId: event.taskId,
    chore,
    actorName: passer?.name ?? '',
    cost: event.cost,
  }));
}

/** Somebody cheered a log. Its author hears about it — never their own kudos. */
async function onReactionAdded(deps: AppDeps, event: ReactionAddedEvent): Promise<void> {
  if (event.authorMemberId === event.reactorMemberId) return;

  const [chore, members] = await Promise.all([
    choreNameOf(deps, event.choreId),
    deps.repos.recipients.listActive(event.householdId),
  ]);
  if (chore === null) return;

  const author = members.find((member) => member.memberId === event.authorMemberId);
  if (author === undefined || !author.notifyKudos) return;
  const reactor = members.find((member) => member.memberId === event.reactorMemberId);

  await deliverNotifications(deps, [author], () => ({
    kind: 'kudos',
    householdId: event.householdId,
    choreId: event.choreId,
    logId: event.logId,
    chore,
    actorName: reactor?.name ?? '',
    emoji: event.emoji,
  }));
}

/**
 * Somebody planned chores into another member's day. The assignee hears about
 * the whole plan in one notification, switches or not, like a pass: chores
 * landing on somebody are not optional news. Planning your own day is silent.
 */
async function onDayPlanned(deps: AppDeps, event: DayPlannedEvent): Promise<void> {
  if (event.assigneeId === event.plannerMemberId) return;
  const count = event.choreIds.length;
  const [onlyChoreId] = event.choreIds;
  if (onlyChoreId === undefined) return;

  const [chore, members] = await Promise.all([
    // Named only when it is the one chore; several are counted, not listed.
    count === 1 ? choreNameOf(deps, onlyChoreId) : Promise.resolve(null),
    deps.repos.recipients.listActive(event.householdId),
  ]);
  if (count === 1 && chore === null) return;

  const assignee = members.find((member) => member.memberId === event.assigneeId);
  if (assignee === undefined) return;
  const planner = members.find((member) => member.memberId === event.plannerMemberId);

  await deliverNotifications(deps, [assignee], () => ({
    kind: 'plan',
    householdId: event.householdId,
    actorName: planner?.name ?? '',
    count,
    chore,
  }));
}

/**
 * Turns what happened into what phones light up with (spec §5).
 *
 * It is subscribed to the bus, which publishes only after the writing
 * transaction has committed and isolates every subscriber, so a push service
 * that is down can neither fail nor roll back the chore somebody just logged.
 */
export function createNotificationDispatcher(deps: AppDeps): EventHandler {
  return async (event: DomainEvent): Promise<void> => {
    switch (event.type) {
      case 'chore_logged':
        return onChoreLogged(deps, event);
      case 'task_passed':
        return onTaskPassed(deps, event);
      case 'reaction_added':
        return onReactionAdded(deps, event);
      case 'log_undone':
        // Taking a log back is a correction, not news: spec §5 has no kind for
        // it, and telling everybody that nothing happened would be noise.
        return;
      case 'day_planned':
        return onDayPlanned(deps, event);
      case 'household_edited':
        // Edits are for the screens that show them (the realtime hub), not
        // for anybody's lock screen.
        return;
    }
  };
}
