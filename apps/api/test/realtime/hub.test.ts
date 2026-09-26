import { describe, expect, it } from 'vitest';
import type { DomainEvent } from '../../src/platform/events.js';
import { changeSignalOf } from '../../src/realtime/application/change-signal.js';
import { createRealtimeHub } from '../../src/realtime/application/hub.js';

const AT = new Date('2026-09-19T10:00:00.000Z');

function dayPlanned(householdId: string): DomainEvent {
  return {
    type: 'day_planned',
    householdId,
    plannerMemberId: 'member-1',
    assigneeId: 'member-1',
    choreIds: ['chore-1'],
    taskIds: ['task-1'],
    plannedOn: '2026-09-19',
    plannedAt: AT,
  };
}

function reactionAdded(householdId: string): DomainEvent {
  return {
    type: 'reaction_added',
    householdId,
    choreId: 'chore-1',
    logId: 'log-1',
    authorMemberId: 'member-1',
    reactorMemberId: 'member-2',
    emoji: '💚',
    reactedAt: AT,
  };
}

const EVENTS: readonly DomainEvent[] = [
  {
    type: 'chore_logged',
    householdId: 'home',
    choreId: 'chore-1',
    logId: 'log-1',
    memberId: 'member-1',
    taskId: null,
    source: 'app',
    points: 10,
    passBonus: 0,
    passedFromId: null,
    streakLength: 1,
    doneAt: AT,
  },
  {
    type: 'log_undone',
    householdId: 'home',
    logId: 'log-1',
    choreId: 'chore-1',
    memberId: 'member-1',
    pointsReversed: 10,
    undoneAt: AT,
  },
  {
    type: 'task_passed',
    householdId: 'home',
    taskId: 'task-1',
    choreId: 'chore-1',
    fromMemberId: 'member-1',
    toMemberId: 'member-2',
    cost: 5,
    dueOn: '2026-09-19',
    passedAt: AT,
  },
  reactionAdded('home'),
  dayPlanned('home'),
];

/** Starts reading a stream, which is the moment its listener is registered. */
function startReading<T>(stream: AsyncGenerator<T>) {
  return stream.next();
}

describe('changeSignalOf', () => {
  it.each([
    ['chore_logged', ['chores', 'tasks', 'points', 'members', 'activity', 'stats']],
    ['log_undone', ['chores', 'tasks', 'points', 'members', 'activity', 'stats']],
    ['task_passed', ['tasks', 'points', 'members', 'activity', 'stats']],
    ['reaction_added', ['activity']],
    ['day_planned', ['tasks']],
  ])('tells a household what to refetch after %s', (type, scopes) => {
    const event = EVENTS.find((candidate) => candidate.type === type);
    if (event === undefined) throw new Error(`No sample for ${type}`);

    expect(changeSignalOf(event)).toEqual({ householdId: 'home', scopes });
  });

  it.each([
    ['chore', ['chores', 'tasks', 'points', 'activity', 'stats']],
    ['settings', ['household', 'tasks', 'stats']],
    ['invite_code', ['household']],
    ['membership', ['household', 'tasks', 'points', 'members', 'stats']],
    ['member_profile', ['tasks', 'points', 'members', 'activity', 'stats']],
    ['reaction', ['activity']],
  ] as const)('tells a household what to refetch after a %s edit', (subject, scopes) => {
    expect(changeSignalOf({ type: 'household_edited', householdId: 'home', subject })).toEqual({
      householdId: 'home',
      scopes,
    });
  });
});

describe('createRealtimeHub', () => {
  it("delivers a household's change only to that household's streams", async () => {
    const hub = createRealtimeHub();
    const home = hub.listen('home');
    const cabin = hub.listen('cabin');
    const homeNext = startReading(home);
    const cabinNext = startReading(cabin);

    await hub.relay(dayPlanned('home'));
    await hub.relay(reactionAdded('cabin'));

    expect(await homeNext).toEqual({
      done: false,
      value: { householdId: 'home', scopes: ['tasks'] },
    });
    expect(await cabinNext).toEqual({
      done: false,
      value: { householdId: 'cabin', scopes: ['activity'] },
    });
    await home.return();
    await cabin.return();
  });

  it('reaches every open stream of the same household', async () => {
    const hub = createRealtimeHub();
    const phone = hub.listen('home');
    const laptop = hub.listen('home');
    const phoneNext = startReading(phone);
    const laptopNext = startReading(laptop);

    await hub.relay(dayPlanned('home'));

    expect((await phoneNext).value).toEqual({ householdId: 'home', scopes: ['tasks'] });
    expect((await laptopNext).value).toEqual({ householdId: 'home', scopes: ['tasks'] });
    await phone.return();
    await laptop.return();
  });

  it('folds changes a slow reader has not picked up yet into one signal', async () => {
    const hub = createRealtimeHub();
    const stream = hub.listen('home');
    const first = startReading(stream);
    await hub.relay(dayPlanned('home'));
    await first;

    // Nobody is reading now; both land in the same pending signal.
    await hub.relay(reactionAdded('home'));
    await hub.relay(dayPlanned('home'));

    expect((await stream.next()).value).toEqual({
      householdId: 'home',
      scopes: ['tasks', 'activity'],
    });
    await stream.return();
  });

  it('lets go of the listener when the stream is aborted', async () => {
    const hub = createRealtimeHub();
    const abort = new AbortController();
    const stream = hub.listen('home', abort.signal);
    const pending = startReading(stream);
    expect(hub.listeners('home')).toBe(1);

    abort.abort();

    expect(await pending).toEqual({ done: true, value: undefined });
    expect(hub.listeners('home')).toBe(0);
  });

  it('lets go of the listener when the reader stops reading', async () => {
    const hub = createRealtimeHub();
    const stream = hub.listen('home');
    const pending = startReading(stream);
    await hub.relay(dayPlanned('home'));
    await pending;

    await stream.return();

    expect(hub.listeners('home')).toBe(0);
  });

  it('ends at once for a signal that was already aborted', async () => {
    const hub = createRealtimeHub();
    const abort = new AbortController();
    abort.abort();

    const stream = hub.listen('home', abort.signal);

    expect(await stream.next()).toEqual({ done: true, value: undefined });
    expect(hub.listeners('home')).toBe(0);
  });
});
