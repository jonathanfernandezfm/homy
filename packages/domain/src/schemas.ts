import { z } from 'zod';
import { assignmentSchema } from './assignment.js';
import { CHORE_AREAS, ICON_KEYS } from './catalog.js';
import type { LocalDate, LocalTime } from './local-date.js';
import { isLocalDate, isLocalTime } from './local-date.js';
import { recurrenceSchema } from './recurrence.js';

const NAME_MAX = 40;

export const localDateSchema = z.custom<LocalDate>(isLocalDate, { error: 'Expected YYYY-MM-DD' });
export const localTimeSchema = z.custom<LocalTime>(isLocalTime, { error: 'Expected HH:mm' });

export const iconKeySchema = z.enum(ICON_KEYS);
export const choreAreaSchema = z.enum(CHORE_AREAS);

export const LOG_SOURCES = ['app', 'qr', 'link', 'widget'] as const;
export const logSourceSchema = z.enum(LOG_SOURCES);
export type LogSource = z.infer<typeof logSourceSchema>;

/** Kudos are deliberately a tiny, warm set: no thumbs, no snark. */
export const REACTION_EMOJIS = ['💚', '🌿', '✨', '🙌', '🐈'] as const;
export const reactionEmojiSchema = z.enum(REACTION_EMOJIS);
export type ReactionEmoji = z.infer<typeof reactionEmojiSchema>;

/** The six member hues from the design language, used for avatars and charts. */
export const MEMBER_COLORS = [
  '#6E8740',
  '#3A7B7E',
  '#E39A3B',
  '#D2573A',
  '#8B6FA8',
  '#B08A5A',
] as const;
export const memberColorSchema = z.enum(MEMBER_COLORS);
export type MemberColor = z.infer<typeof memberColorSchema>;

export const AVATAR_KEYS = [
  'cat',
  'fox',
  'owl',
  'frog',
  'rabbit',
  'bear',
  'hedgehog',
  'deer',
] as const;
export const avatarKeySchema = z.enum(AVATAR_KEYS);
export type AvatarKey = z.infer<typeof avatarKeySchema>;

/**
 * IANA zone names are `Area/Location[/Location...]`, or the special `UTC`.
 * This rejects fixed offsets (`+05:00`, `-0330`) and abbreviations (`EST`,
 * `CET`) that `Intl.DateTimeFormat` otherwise accepts as a loose alias.
 */
const TIME_ZONE_SHAPE = /^[A-Za-z_]+(\/[A-Za-z0-9_+-]+)+$|^UTC$/;

/** The runtime is the only authority on which IANA zones it actually knows. */
export function isTimeZone(value: unknown): boolean {
  if (typeof value !== 'string' || value.length === 0) return false;
  if (!TIME_ZONE_SHAPE.test(value)) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

export const timeZoneSchema = z.string().refine(isTimeZone, { error: 'Unknown IANA time zone' });

const displayNameSchema = z.string().trim().min(1).max(NAME_MAX);

export const householdInputSchema = z.object({
  name: displayNameSchema,
  timezone: timeZoneSchema,
});
export type HouseholdInput = z.infer<typeof householdInputSchema>;

export const choreInputSchema = z.object({
  name: displayNameSchema,
  iconKey: iconKeySchema,
  area: choreAreaSchema,
  /** Custom chores are not limited to the effort table, only to a sane range. */
  points: z.int().min(1).max(50),
  recurrence: recurrenceSchema.nullable().default(null),
  assignment: assignmentSchema,
  reminderTime: localTimeSchema.nullable().default(null),
});
export type ChoreInput = z.infer<typeof choreInputSchema>;
