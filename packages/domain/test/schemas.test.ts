import { describe, expect, it } from 'vitest';
import {
  AVATAR_KEYS,
  avatarKeySchema,
  choreInputSchema,
  householdInputSchema,
  localTimeSchema,
  logSourceSchema,
  MEMBER_COLORS,
  memberColorSchema,
  reactionEmojiSchema,
} from '../src/index.js';

const validChore = {
  name: 'Wash the dishes',
  iconKey: 'dishes',
  area: 'kitchen',
  points: 10,
  assignment: { mode: 'anyone' },
};

describe('logSourceSchema', () => {
  it.each(['app', 'qr', 'link', 'widget'])('accepts %o', (source) => {
    expect(logSourceSchema.parse(source)).toBe(source);
  });

  it.each(['APP', 'sms', '', 'nfc'])('rejects %o', (source) => {
    expect(logSourceSchema.safeParse(source).success).toBe(false);
  });
});

describe('reactionEmojiSchema', () => {
  it.each(['💚', '🌿', '✨', '🙌', '🐈'])('accepts %s', (emoji) => {
    expect(reactionEmojiSchema.parse(emoji)).toBe(emoji);
  });

  it.each(['👍', '💩', 'x', ''])('rejects %o', (emoji) => {
    expect(reactionEmojiSchema.safeParse(emoji).success).toBe(false);
  });
});

describe('member colors and avatars', () => {
  it('exposes the six cozy hues from the design language', () => {
    expect(MEMBER_COLORS).toEqual([
      '#6E8740',
      '#3A7B7E',
      '#E39A3B',
      '#D2573A',
      '#8B6FA8',
      '#B08A5A',
    ]);
    for (const color of MEMBER_COLORS) {
      expect(memberColorSchema.parse(color)).toBe(color);
    }
  });

  it('rejects colors outside the palette', () => {
    expect(memberColorSchema.safeParse('#000000').success).toBe(false);
    expect(memberColorSchema.safeParse('#6e8740').success).toBe(false);
  });

  it('exposes the eight animal avatars', () => {
    expect(AVATAR_KEYS).toEqual([
      'cat',
      'fox',
      'owl',
      'frog',
      'rabbit',
      'bear',
      'hedgehog',
      'deer',
    ]);
    expect(avatarKeySchema.parse('owl')).toBe('owl');
    expect(avatarKeySchema.safeParse('dragon').success).toBe(false);
  });
});

describe('localTimeSchema', () => {
  it.each(['00:00', '09:00', '23:59'])('accepts %o', (time) => {
    expect(localTimeSchema.parse(time)).toBe(time);
  });

  it.each(['9:00', '24:00', '23:60', '09:00:00', ''])('rejects %o', (time) => {
    expect(localTimeSchema.safeParse(time).success).toBe(false);
  });
});

describe('householdInputSchema', () => {
  it.each([
    'Europe/Madrid',
    'America/New_York',
    'UTC',
    'America/Argentina/Buenos_Aires',
    'Etc/GMT+5',
  ])('accepts the %o timezone', (timezone) => {
    expect(householdInputSchema.parse({ name: 'Home', timezone })).toEqual({
      name: 'Home',
      timezone,
    });
  });

  it('trims the household name', () => {
    expect(householdInputSchema.parse({ name: '  Home  ', timezone: 'UTC' }).name).toBe('Home');
  });

  it.each(['', '   ', 'x'.repeat(41)])('rejects the name %o', (name) => {
    expect(householdInputSchema.safeParse({ name, timezone: 'UTC' }).success).toBe(false);
  });

  it.each(['Not/A_Zone', 'Madrid', '', '+05:00', '-0330', '+05', 'EST', 'CET'])(
    'rejects the timezone %o',
    (timezone) => {
      expect(householdInputSchema.safeParse({ name: 'Home', timezone }).success).toBe(false);
    },
  );
});

describe('choreInputSchema', () => {
  it('fills in the optional parts of a minimal chore', () => {
    expect(choreInputSchema.parse(validChore)).toEqual({
      ...validChore,
      recurrence: null,
      reminderTime: null,
    });
  });

  it('accepts a fully configured recurring chore', () => {
    const chore = {
      ...validChore,
      recurrence: { kind: 'weekly', weekdays: [1, 4] },
      assignment: { mode: 'rotate', memberIds: ['a', 'b'], period: 'week' },
      reminderTime: '08:30',
    };
    expect(choreInputSchema.parse(chore)).toEqual(chore);
  });

  it.each([
    { ...validChore, name: '' },
    { ...validChore, name: 'x'.repeat(41) },
    { ...validChore, iconKey: 'spaceship' },
    { ...validChore, area: 'garage' },
    { ...validChore, points: 0 },
    { ...validChore, points: 51 },
    { ...validChore, points: 10.5 },
    { ...validChore, reminderTime: '24:00' },
    { ...validChore, assignment: { mode: 'rotate', memberIds: [], period: 'week' } },
  ])('rejects %j', (chore) => {
    expect(choreInputSchema.safeParse(chore).success).toBe(false);
  });

  it('keeps the chore points range wider than the catalog effort table', () => {
    expect(choreInputSchema.parse({ ...validChore, points: 1 }).points).toBe(1);
    expect(choreInputSchema.parse({ ...validChore, points: 50 }).points).toBe(50);
  });
});
