import { type LogSource, localTimeOf, REACTION_EMOJIS, type ReactionEmoji } from '@hofy/domain';
import type { TFunction } from 'i18next';

/**
 * The activity feed, in words.
 *
 * Copy decisions live here rather than in the components, the same way
 * `today-labels.ts` holds Home's: "just now" versus "14:32" is a judgement about
 * what a reader wants to know, and a component is not somewhere that judgement
 * can be tested.
 *
 * The voice is spec §1's. An entry says what somebody *did*; nothing here counts
 * what anybody failed to do, and a pass is described as handing a turn on, never
 * as dodging one.
 */

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;

/**
 * How recent an entry has to be to be described in words rather than by the
 * clock. Six hours: inside that, "3 h ago" is what somebody means when they ask
 * when the kitchen was last done; beyond it, the clock time is more use than a
 * count of hours.
 */
const RELATIVE_WINDOW_MS = 6 * HOUR_MS;

/**
 * When an entry happened: "Just now", "12 min ago", "3 h ago", or the clock in
 * the household's own timezone.
 *
 * A device clock that is behind the server's can make a fresh entry look like it
 * is from the future. That is a clock disagreement, not a fact about the entry,
 * so anything at or after `now` reads "Just now" rather than a negative count —
 * the same call `undo-window.ts` makes about a countdown.
 */
export function entryTimeLabel(
  t: TFunction,
  occurredAt: Date,
  now: Date,
  timezone: string,
): string {
  const elapsed = now.getTime() - occurredAt.getTime();
  if (!Number.isFinite(elapsed) || elapsed < MINUTE_MS) return t('activity.justNow');
  if (elapsed < HOUR_MS) {
    return t('activity.minutesAgo', { count: Math.floor(elapsed / MINUTE_MS) });
  }
  if (elapsed < RELATIVE_WINDOW_MS) {
    return t('activity.hoursAgo', { count: Math.floor(elapsed / HOUR_MS) });
  }
  return localTimeOf(occurredAt, timezone);
}

/** What an entry calls the person it is about. Your own entries say "You". */
export function personLabel(t: TFunction, name: string, isMine: boolean): string {
  return isMine ? t('activity.you') : name;
}

export interface LogMetaInput {
  readonly name: string;
  readonly isMine: boolean;
  readonly time: string;
}

/** "Ana · 14:32" under a logged chore. */
export function logMetaLabel(t: TFunction, input: LogMetaInput): string {
  return t('activity.loggedMeta', {
    name: personLabel(t, input.name, input.isMine),
    time: input.time,
  });
}

export interface PassMetaInput {
  readonly name: string;
  readonly isMine: boolean;
  /** `null` when the receiver's membership is no longer readable. */
  readonly toName: string | null;
  readonly time: string;
}

/** "Ana passed it to Luis · 14:32" under a handed-on task. */
export function passMetaLabel(t: TFunction, input: PassMetaInput): string {
  const name = personLabel(t, input.name, input.isMine);
  if (input.toName === null) return t('activity.passedMetaNobody', { name, time: input.time });
  return t('activity.passedMeta', { name, to: input.toName, time: input.time });
}

/**
 * Where a log came from, when that is worth saying.
 *
 * A tap on Home is the ordinary way and gets no chip — labelling the default is
 * noise. A sticker, a link or the widget each say so, because "somebody scanned
 * the fridge" is a small, pleasant fact about the house.
 */
export function sourceLabel(t: TFunction, source: LogSource): string | null {
  switch (source) {
    case 'qr':
      return t('activity.sourceQr');
    case 'link':
      return t('activity.sourceLink');
    case 'widget':
      return t('activity.sourceWidget');
    case 'app':
      return null;
  }
}

/**
 * The kudos palette with a name for each emoji.
 *
 * Positional against `REACTION_EMOJIS` in `@hofy/domain`, which is the one
 * place the five are decided. Without names a screen reader announces five
 * identical buttons, because an emoji's own description is not something a
 * React Native accessibility label can be relied on to produce.
 */
const EMOJI_KEYS = ['heart', 'sprig', 'sparkle', 'hands', 'cat'] as const;

export interface KudosOptionLabel {
  readonly emoji: ReactionEmoji;
  readonly label: string;
}

export function kudosOptions(t: TFunction): readonly KudosOptionLabel[] {
  return REACTION_EMOJIS.map((emoji, index) => ({
    emoji,
    label: t(`activity.emoji.${EMOJI_KEYS[index] ?? 'heart'}` as 'activity.emoji.heart'),
  }));
}

/** How many thanks an entry has collected, for the screen reader. */
export function kudosCountLabel(t: TFunction, total: number): string {
  return total === 0 ? t('activity.kudosNone') : t('activity.kudosCount', { count: total });
}

export interface EntryReadoutInput {
  /** Already translated. */
  readonly choreName: string;
  readonly meta: string;
  /** "+10 pts" or "−20 pts", already worded. */
  readonly points: string;
  readonly kudos: string;
}

/**
 * The whole entry as one sentence, because a feed row is one thing to a screen
 * reader and five separate focus stops would be five times the work to hear.
 */
export function entryReadout(input: EntryReadoutInput): string {
  return [input.choreName, input.meta, input.points, input.kudos].join('. ');
}
