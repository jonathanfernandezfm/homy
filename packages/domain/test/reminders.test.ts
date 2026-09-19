import { describe, expect, it } from 'vitest';
import { isRemindable, parseLocalDate, reminderTone } from '../src/index.js';

const date = (value: string) => parseLocalDate(value);
const dueOn = date('2024-05-10');

const remindable = (overrides: Partial<Parameters<typeof isRemindable>[0]> = {}) =>
  isRemindable({
    dueOn,
    lastRemindedOn: null,
    today: dueOn,
    localTime: '09:00',
    reminderTime: '09:00',
    ...overrides,
  });

describe('isRemindable', () => {
  it('reminds on the due date once the reminder time has arrived', () => {
    expect(remindable()).toBe(true);
    expect(remindable({ localTime: '23:59' })).toBe(true);
  });

  it('waits until the reminder time', () => {
    expect(remindable({ localTime: '08:59' })).toBe(false);
    expect(remindable({ localTime: '00:00' })).toBe(false);
  });

  it('keeps nudging for three days after the due date', () => {
    expect(remindable({ today: date('2024-05-11') })).toBe(true);
    expect(remindable({ today: date('2024-05-13') })).toBe(true);
  });

  it('gives up on the fourth day', () => {
    expect(remindable({ today: date('2024-05-14') })).toBe(false);
  });

  it('says nothing before the task is due', () => {
    expect(remindable({ today: date('2024-05-09') })).toBe(false);
  });

  it('reminds at most once a day', () => {
    expect(remindable({ lastRemindedOn: dueOn })).toBe(false);
    expect(remindable({ today: date('2024-05-11'), lastRemindedOn: dueOn })).toBe(true);
    expect(remindable({ today: date('2024-05-11'), lastRemindedOn: date('2024-05-11') })).toBe(
      false,
    );
  });

  it('refuses a malformed dueOn instead of nudging on a NaN day count', () => {
    expect(remindable({ dueOn: 'garbage' as unknown as typeof dueOn })).toBe(false);
  });

  it('refuses a malformed today instead of nudging on a NaN day count', () => {
    expect(remindable({ today: 'garbage' as unknown as typeof dueOn })).toBe(false);
  });

  it('refuses a malformed lastRemindedOn', () => {
    expect(remindable({ lastRemindedOn: 'garbage' as unknown as typeof dueOn })).toBe(false);
  });
});

describe('reminderTone', () => {
  it('is gentle on the due date', () => {
    expect(reminderTone(dueOn, dueOn)).toBe('due_today');
  });

  it('switches to "still waiting" once the task is overdue', () => {
    expect(reminderTone(dueOn, date('2024-05-11'))).toBe('still_waiting');
    expect(reminderTone(dueOn, date('2024-05-13'))).toBe('still_waiting');
  });
});
