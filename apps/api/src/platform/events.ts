import type { LogSource, ReactionEmoji } from '@homy/domain';

/**
 * What happened, stated in the household's own language. Use-cases publish these
 * after their transaction commits so anything downstream — the activity feed,
 * notifications, a future webhook — can react without the use-case knowing.
 */
export type DomainEvent = ChoreLoggedEvent | TaskPassedEvent | LogUndoneEvent | ReactionAddedEvent;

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
