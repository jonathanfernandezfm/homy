import { type LocalDate, parseLocalDate } from '@homy/domain';
import { describe, expect, it } from 'vitest';
import { greetingKeyAt, greetingKeyFor } from '../src/features/home/greeting';
import { choreLabel, dueLabel, turnLabel } from '../src/features/home/today-labels';
import {
  buildTodayList,
  type TaskGroupRow,
  type TaskGroupsShape,
} from '../src/features/home/today-tasks';

const TODAY = parseLocalDate('2026-09-20');
const ME = 'member-me';
const THEM = 'member-them';

interface RowOptions {
  readonly id?: string;
  readonly choreId?: string;
  readonly name?: string;
  readonly points?: number;
  readonly dueOn?: LocalDate;
  readonly assigneeId?: string | null;
  readonly assigneeName?: string;
}

function row(options: RowOptions = {}): TaskGroupRow {
  const assigneeId = options.assigneeId === undefined ? ME : options.assigneeId;
  return {
    task: {
      id: options.id ?? 'task-1',
      dueOn: options.dueOn ?? TODAY,
      assigneeId,
    },
    chore: {
      id: options.choreId ?? 'chore-1',
      name: options.name ?? 'Wipe the table',
      iconKey: 'table',
      points: options.points ?? 10,
    },
    assignee:
      assigneeId === null
        ? null
        : { id: assigneeId, name: options.assigneeName ?? (assigneeId === ME ? 'Ana' : 'Luis') },
  };
}

function groups(partial: Partial<TaskGroupsShape>): TaskGroupsShape {
  return { overdue: [], today: [], upcoming: [], ...partial };
}

describe('buildTodayList', () => {
  it('keeps upcoming tasks out of Today', () => {
    const list = buildTodayList({
      groups: groups({
        today: [row({ id: 'now' })],
        upcoming: [row({ id: 'later', dueOn: parseLocalDate('2026-09-27') })],
      }),
      memberId: ME,
      today: TODAY,
    });

    expect(list.mine.map((item) => item.taskId)).toEqual(['now']);
    expect(list.others).toHaveLength(0);
  });

  it('files a task assigned to somebody else under the rest of the house', () => {
    const list = buildTodayList({
      groups: groups({ today: [row({ id: 'theirs', assigneeId: THEM })] }),
      memberId: ME,
      today: TODAY,
    });

    expect(list.mine).toHaveLength(0);
    expect(list.others.map((item) => item.taskId)).toEqual(['theirs']);
    expect(list.others[0]?.assigneeName).toBe('Luis');
  });

  it('treats a task nobody owns as waiting for the reader', () => {
    const list = buildTodayList({
      groups: groups({ today: [row({ id: 'anyone', assigneeId: null })] }),
      memberId: ME,
      today: TODAY,
    });

    expect(list.mine.map((item) => item.taskId)).toEqual(['anyone']);
    expect(list.mine[0]?.assigneeName).toBeNull();
  });

  it('puts what slipped before what is due, oldest first', () => {
    const list = buildTodayList({
      groups: groups({
        today: [row({ id: 'today' })],
        overdue: [
          row({ id: 'three-days', dueOn: parseLocalDate('2026-09-17') }),
          row({ id: 'yesterday', dueOn: parseLocalDate('2026-09-19') }),
        ],
      }),
      memberId: ME,
      today: TODAY,
    });

    expect(list.mine.map((item) => item.taskId)).toEqual(['three-days', 'yesterday', 'today']);
    expect(list.mine.map((item) => item.daysLate)).toEqual([3, 1, 0]);
    expect(list.mine.map((item) => item.due)).toEqual(['overdue', 'overdue', 'today']);
    expect(list.overdueCount).toBe(2);
  });

  it('breaks a tie on the stored name, not the translated one', () => {
    const list = buildTodayList({
      groups: groups({
        today: [
          row({ id: 'b', choreId: 'chore-b', name: 'chore.wash-dishes' }),
          row({ id: 'a', choreId: 'chore-a', name: 'chore.take-out-trash' }),
        ],
      }),
      memberId: ME,
      today: TODAY,
    });

    expect(list.mine.map((item) => item.taskId)).toEqual(['a', 'b']);
  });

  it('leaves out a task whose log is in flight, and stops counting it as overdue', () => {
    const shape = groups({
      overdue: [
        row({ id: 'logging', dueOn: parseLocalDate('2026-09-18') }),
        row({ id: 'waiting', choreId: 'chore-2', dueOn: parseLocalDate('2026-09-19') }),
      ],
    });

    const before = buildTodayList({ groups: shape, memberId: ME, today: TODAY });
    expect(before.overdueCount).toBe(2);

    const during = buildTodayList({
      groups: shape,
      memberId: ME,
      today: TODAY,
      hiddenTaskIds: ['logging'],
    });
    expect(during.mine.map((item) => item.taskId)).toEqual(['waiting']);
    expect(during.overdueCount).toBe(1);
    expect(during.isEmpty).toBe(false);
  });

  it('is empty when everything on screen is hidden', () => {
    const list = buildTodayList({
      groups: groups({ today: [row({ id: 'only' })] }),
      memberId: ME,
      today: TODAY,
      hiddenTaskIds: ['only'],
    });

    expect(list.isEmpty).toBe(true);
  });

  it('never reports a negative delay when the API and the screen disagree on the day', () => {
    // `overdue` according to the server, dated tomorrow according to this device.
    const list = buildTodayList({
      groups: groups({ overdue: [row({ id: 'skewed', dueOn: parseLocalDate('2026-09-21') })] }),
      memberId: ME,
      today: TODAY,
    });

    expect(list.mine[0]?.daysLate).toBe(0);
  });

  it('claims nothing for the reader while their membership is unknown', () => {
    const list = buildTodayList({
      groups: groups({ today: [row({ id: 'theirs', assigneeId: THEM })] }),
      memberId: null,
      today: TODAY,
    });

    expect(list.mine).toHaveLength(0);
    expect(list.others).toHaveLength(1);
  });
});

/** A stand-in for i18next: returns the key plus whatever it was given. */
function fakeT(key: string, options?: Record<string, unknown>): string {
  if (options === undefined) return key;
  const parts = Object.entries(options).map(([name, value]) => `${name}=${String(value)}`);
  return `${key}(${parts.join(',')})`;
}

// biome-ignore lint/suspicious/noExplicitAny: the fake only needs to be callable.
const t = fakeT as any;

describe('dueLabel', () => {
  it('says when it was due, never how late somebody is', () => {
    expect(dueLabel(t, { due: 'today', daysLate: 0 })).toBe('home.dueToday');
    expect(dueLabel(t, { due: 'overdue', daysLate: 1 })).toContain('home.overdue');
    expect(dueLabel(t, { due: 'overdue', daysLate: 1 })).toContain('home.whenYesterday');
    expect(dueLabel(t, { due: 'overdue', daysLate: 4 })).toContain('home.whenDays');
    expect(dueLabel(t, { due: 'overdue', daysLate: 4 })).toContain('count=4');
  });

  it('calls a same-day rounding error yesterday rather than "0 days ago"', () => {
    expect(dueLabel(t, { due: 'overdue', daysLate: 0 })).toContain('home.whenYesterday');
  });
});

describe('turnLabel', () => {
  it('stays quiet about a turn that is the readers own', () => {
    expect(turnLabel(t, { assigneeName: 'Ana', mine: true })).toBeNull();
  });

  it('names somebody else', () => {
    expect(turnLabel(t, { assigneeName: 'Luis', mine: false })).toContain('home.assignedTo');
    expect(turnLabel(t, { assigneeName: 'Luis', mine: false })).toContain('Luis');
  });

  it('says a chore is open to anyone, even when it counts as the readers', () => {
    expect(turnLabel(t, { assigneeName: null, mine: true })).toBe('home.anyone');
  });
});

describe('choreLabel', () => {
  it('translates a catalog chore and leaves a typed one alone', () => {
    expect(choreLabel(t, { choreName: 'chore.wash-dishes' })).toBe('chore.wash-dishes');
    expect(choreLabel(t, { choreName: 'Feed the sourdough' })).toBe('Feed the sourdough');
  });
});

describe('greetingKeyFor', () => {
  it('changes at noon and at seven', () => {
    expect(greetingKeyFor(0)).toBe('home.greetingMorning');
    expect(greetingKeyFor(11)).toBe('home.greetingMorning');
    expect(greetingKeyFor(12)).toBe('home.greetingAfternoon');
    expect(greetingKeyFor(18)).toBe('home.greetingAfternoon');
    expect(greetingKeyFor(19)).toBe('home.greetingEvening');
    expect(greetingKeyFor(23)).toBe('home.greetingEvening');
  });

  it('falls back rather than throwing on a clock that makes no sense', () => {
    expect(greetingKeyFor(Number.NaN)).toBe('home.greetingMorning');
  });

  it('reads the hour off a date in the device timezone', () => {
    const at = new Date(2026, 8, 20, 20, 30);
    expect(greetingKeyAt(at)).toBe('home.greetingEvening');
  });
});
