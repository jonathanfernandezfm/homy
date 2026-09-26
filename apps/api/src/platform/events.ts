import type { LogSource, ReactionEmoji } from '@homy/domain';

/**
 * What happened, stated in the household's own language. Use-cases publish these
 * after their transaction commits so anything downstream — the activity feed,
 * notifications, a future webhook — can react without the use-case knowing.
 */
export type DomainEvent =
  | ChoreLoggedEvent
  | TaskPassedEvent
  | LogUndoneEvent
  | ReactionAddedEvent
  | DayPlannedEvent
  | HouseholdEditedEvent;

export interface ChoreLoggedEvent {
  readonly type: 'chore_logged';
  readonly householdId: string;
  readonly choreId: string;
  readonly logId: string;
  /** Membership id of whoever logged it, not their user id. */
  readonly memberId: string;
  readonly taskId: string | null;
  readonly source: LogSource;
  readonly points: number;
  readonly passBonus: number;
  /** Who the passed task was rescued from, when this log closed one. */
  readonly passedFromId: string | null;
  /** Length of the logger's run on this chore, counting this log. */
  readonly streakLength: number;
  readonly doneAt: Date;
}

export interface TaskPassedEvent {
  readonly type: 'task_passed';
  readonly householdId: string;
  readonly taskId: string;
  readonly choreId: string;
  readonly fromMemberId: string;
  readonly toMemberId: string;
  readonly cost: number;
  readonly dueOn: string;
  readonly passedAt: Date;
}

export interface LogUndoneEvent {
  readonly type: 'log_undone';
  readonly householdId: string;
  readonly logId: string;
  readonly choreId: string;
  readonly memberId: string;
  /** Points taken back, chore points plus any pass bonus. */
  readonly pointsReversed: number;
  readonly undoneAt: Date;
}

/** Kudos. Only a *new* reaction announces itself; changing the emoji does not. */
export interface ReactionAddedEvent {
  readonly type: 'reaction_added';
  readonly householdId: string;
  readonly choreId: string;
  readonly logId: string;
  /** Whose log was cheered. */
  readonly authorMemberId: string;
  readonly reactorMemberId: string;
  readonly emoji: ReactionEmoji;
  readonly reactedAt: Date;
}

/** Somebody put chores on today's list, for themselves or for another member. */
export interface DayPlannedEvent {
  readonly type: 'day_planned';
  readonly householdId: string;
  readonly plannerMemberId: string;
  readonly assigneeId: string;
  /** In the order the planner picked them. */
  readonly choreIds: readonly string[];
  /** The planned task of each chore, in the same order. */
  readonly taskIds: readonly string[];
  /** The household's local date the chores were planned into. */
  readonly plannedOn: string;
  readonly plannedAt: Date;
}

/** What a `HouseholdEditedEvent` changed. */
export type HouseholdEditSubject =
  /** A chore was created, edited, archived, restored or (un)favorited. */
  | 'chore'
  /** Name, timezone, streak threshold or default reminder time. */
  | 'settings'
  | 'invite_code'
  /** Somebody joined, left or was removed. */
  | 'membership'
  /** A member's name or avatar, as every household they are in shows it. */
  | 'member_profile'
  /** A reaction changed or was taken back; a new one is `reaction_added`. */
  | 'reaction';

/**
 * Something the rest of the household can see changed, but nobody is told
 * about it: open screens refresh, phones stay dark. Deliberately thin — who
 * did it and what exactly changed are not needed by anything listening.
 */
export interface HouseholdEditedEvent {
  readonly type: 'household_edited';
  readonly householdId: string;
  readonly subject: HouseholdEditSubject;
}

export type DomainEventType = DomainEvent['type'];

export interface EventPublisher {
  publish(event: DomainEvent): void | Promise<void>;
}

/** The default: nothing listens yet, and nothing should break because of it. */
export const noopEvents: EventPublisher = { publish: () => {} };

export type EventHandler = (event: DomainEvent) => void | Promise<void>;

/** A publisher anything can plug into, so wiring stays out of the use-cases. */
export interface EventBus extends EventPublisher {
  subscribe(handler: EventHandler): void;
}

/**
 * Fans one event out to every subscriber, isolating each of them: a notification
 * that cannot be sent must not stop the next subscriber, and must never reach
 * the use-case that published the event.
 */
export function createEventBus(): EventBus {
  const handlers: EventHandler[] = [];
  return {
    subscribe: (handler) => {
      handlers.push(handler);
    },
    publish: async (event) => {
      for (const handler of handlers) {
        try {
          await handler(event);
        } catch (cause) {
          console.error(`Subscriber failed for ${event.type}`, cause);
        }
      }
    },
  };
}

/**
 * Publishes after the write is already durable. A subscriber that throws is a
 * subscriber's problem: the chore was still logged, so the caller must not see
 * an error.
 */
export async function publishEvent(events: EventPublisher, event: DomainEvent): Promise<void> {
  try {
    await events.publish(event);
  } catch (cause) {
    console.error(`Subscriber failed for ${event.type}`, cause);
  }
}

/** Announces an edit the household can see, once it is durable. */
export function publishEdit(
  events: EventPublisher,
  householdId: string,
  subject: HouseholdEditSubject,
): Promise<void> {
  return publishEvent(events, { type: 'household_edited', householdId, subject });
}
