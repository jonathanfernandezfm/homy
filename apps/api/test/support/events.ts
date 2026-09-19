import type { DomainEvent, DomainEventType, EventPublisher } from '../../src/platform/events.js';

export interface RecordingEvents extends EventPublisher {
  readonly published: DomainEvent[];
  /** The published events of one kind, narrowed to that kind's payload. */
  ofType<T extends DomainEventType>(type: T): Extract<DomainEvent, { type: T }>[];
}

/** The stand-in for whatever T5 plugs in: it just remembers what happened. */
export function createRecordingEvents(): RecordingEvents {
  const published: DomainEvent[] = [];
  return {
    published,
    publish: (event) => {
      published.push(event);
    },
    ofType: <T extends DomainEventType>(type: T) =>
      published.filter((event): event is Extract<DomainEvent, { type: T }> => event.type === type),
  };
}
