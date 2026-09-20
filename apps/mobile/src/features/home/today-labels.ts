import type { TFunction } from 'i18next';
import { translateChoreName } from '../../lib/i18n/chore-name';
import type { TodayItem } from './today-tasks';

/**
 * The sentences Today puts under a chore's name.
 *
 * They take `t` rather than returning a key and some parameters, the same way
 * `errorMessageForReason` does: the choice between "yesterday" and "3 days ago"
 * is a copy decision, and pretending otherwise only moves the `if` into a
 * component where it cannot be tested.
 *
 * The voice matters here more than anywhere else on Home. An overdue chore is
 * described by *when it was due*, never by how many days somebody has failed to
 * do it, and never with a word like "late" (spec §1, "fairness without blame").
 */

/** How many days ago still counts as "yesterday". */
const YESTERDAY = 1;

export function dueLabel(t: TFunction, item: Pick<TodayItem, 'due' | 'daysLate'>): string {
  if (item.due === 'today') return t('home.dueToday');
  const when =
    item.daysLate <= YESTERDAY
      ? t('home.whenYesterday')
      : t('home.whenDays', { count: item.daysLate });
  return t('home.overdue', { when });
}

/**
 * Whose turn it is, or that it is nobody's in particular.
 *
 * `null` for a task assigned to the reader: Home is their screen, and "Ana's
 * turn" under every one of Ana's own chores is noise.
 */
export function turnLabel(
  t: TFunction,
  item: Pick<TodayItem, 'assigneeName' | 'mine'>,
): string | null {
  if (item.assigneeName === null) return t('home.anyone');
  if (item.mine) return null;
  return t('home.assignedTo', { name: item.assigneeName });
}

/** A chore's name as the reader should see it (catalog chores are stored by key). */
export function choreLabel(t: TFunction, item: Pick<TodayItem, 'choreName'>): string {
  return translateChoreName(t, item.choreName);
}

/** "12 points", for a screen reader — the badge itself only draws the number. */
export function pointsLabel(t: TFunction, points: number): string {
  return t('common.points', { count: points });
}
