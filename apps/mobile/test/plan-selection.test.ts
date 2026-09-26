import type { ChoreArea } from '@homy/domain';
import { describe, expect, it } from 'vitest';
import {
  assigneeOptions,
  choresInToday,
  groupChoresByArea,
  type PlannableChoreRow,
  plannableSelection,
  resolveAssignee,
  toggleChore,
} from '../src/features/plan-day/plan-selection';

function chore(id: string, area: ChoreArea, name = `Chore ${id}`): PlannableChoreRow {
  return { chore: { id, name, iconKey: 'broom', area } };
}

const taskFor = (choreId: string) => ({ chore: { id: choreId } });

const ME = { id: 'm-me', name: 'Jonathan' };
const ANA = { id: 'm-ana', name: 'Ana' };
const LUIS = { id: 'm-luis', name: 'Luis' };

describe('choresInToday', () => {
  it('is every chore due today or overdue, and nothing upcoming', () => {
    const inToday = choresInToday({
      overdue: [taskFor('c1')],
      today: [taskFor('c2')],
    });
    expect([...inToday].sort()).toEqual(['c1', 'c2']);
  });

  it('is empty while the task list has not arrived', () => {
    expect(choresInToday(undefined).size).toBe(0);
  });
});

describe('groupChoresByArea', () => {
  const rows = [
    chore('c1', 'cleaning'),
    chore('c2', 'kitchen'),
    chore('c3', 'cleaning'),
    chore('c4', 'pets'),
  ];

  it("sections in the domain's area order and drops empty areas", () => {
    const groups = groupChoresByArea(rows, new Set());
    expect(groups.map((group) => group.area)).toEqual(['kitchen', 'cleaning', 'pets']);
  });

  it("keeps the list's own order inside an area", () => {
    const cleaning = groupChoresByArea(rows, new Set()).find((group) => group.area === 'cleaning');
    expect(cleaning?.chores.map((item) => item.id)).toEqual(['c1', 'c3']);
  });

  it('flags the chores already in Today', () => {
    const flags = groupChoresByArea(rows, new Set(['c3']))
      .flatMap((group) => group.chores)
      .map((item) => [item.id, item.inToday]);
    expect(Object.fromEntries(flags)).toEqual({ c1: false, c2: false, c3: true, c4: false });
  });

  it('tints by position in the whole list, so sections do not restart the pattern', () => {
    const tints = groupChoresByArea(rows, new Set())
      .flatMap((group) => group.chores)
      .map((item) => [item.id, item.tintIndex]);
    expect(Object.fromEntries(tints)).toEqual({ c1: 0, c2: 1, c3: 2, c4: 3 });
  });

  it('is empty for a house with no chores', () => {
    expect(groupChoresByArea([], new Set())).toEqual([]);
  });
});

describe('toggleChore', () => {
  const order = ['c1', 'c2', 'c3'];

  it('adds and removes a chore', () => {
    const added = toggleChore([], 'c2', order);
    expect(added).toEqual(['c2']);
    expect(toggleChore(added, 'c2', order)).toEqual([]);
  });

  it('keeps the list order, not the tapping order', () => {
    const selected = toggleChore(toggleChore(['c3'], 'c1', order), 'c2', order);
    expect(selected).toEqual(['c1', 'c2', 'c3']);
  });

  it('drops a chore that has left the list', () => {
    expect(toggleChore(['gone'], 'c1', order)).toEqual(['c1']);
  });
});

describe('plannableSelection', () => {
  it('counts only chores still listed, in list order', () => {
    expect(plannableSelection(['c3', 'gone', 'c1'], ['c1', 'c2', 'c3'])).toEqual(['c1', 'c3']);
  });
});

describe('assigneeOptions', () => {
  it('puts the reader first and marks them', () => {
    const options = assigneeOptions([ANA, ME, LUIS], ME.id);
    expect(options.map((option) => [option.id, option.isSelf])).toEqual([
      [ME.id, true],
      [ANA.id, false],
      [LUIS.id, false],
    ]);
  });

  it('lists everybody as somebody else while the reader is unknown', () => {
    const options = assigneeOptions([ANA, LUIS], null);
    expect(options.every((option) => !option.isSelf)).toBe(true);
    expect(options).toHaveLength(2);
  });
});

describe('resolveAssignee', () => {
  const members = [ME, ANA];

  it('defaults to the reader', () => {
    expect(resolveAssignee(null, members, ME.id)).toBe(ME.id);
  });

  it('keeps the member the reader picked', () => {
    expect(resolveAssignee(ANA.id, members, ME.id)).toBe(ANA.id);
  });

  it('falls back to the reader when the pick has left the house', () => {
    expect(resolveAssignee(LUIS.id, members, ME.id)).toBe(ME.id);
  });

  it('picks nobody rather than a stranger while the reader is not listed', () => {
    expect(resolveAssignee(null, [ANA], ME.id)).toBeNull();
    expect(resolveAssignee(null, members, null)).toBeNull();
  });
});
