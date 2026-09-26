import type { CopyKey, NotificationLocale } from './copy.js';
import { catalogNameIn, copyFor, fill, resolveLocale } from './copy.js';
import type { ChoreName, Notification, NotificationData } from './ports.js';

export interface ComposedNotification {
  readonly title: string;
  readonly body: string;
  readonly data: NotificationData;
}

/**
 * A catalog chore stores `chore.<key>` where its name would be, so it can be
 * read in every member's language; a custom chore stores what somebody typed,
 * which is already the right words.
 */
function choreNameIn(chore: ChoreName, locale: NotificationLocale): string {
  if (chore.catalogKey === null) return chore.name;
  return catalogNameIn(locale, chore.catalogKey) ?? chore.name;
}

function keyOf(notification: Notification): CopyKey {
  switch (notification.kind) {
    case 'reminder':
      return notification.tone === 'due_today' ? 'reminder_due_today' : 'reminder_still_waiting';
    case 'plan':
      return notification.chore === null ? 'plan_many' : 'plan_one';
    default:
      return notification.kind;
  }
}

function valuesOf(
  notification: Notification,
  locale: NotificationLocale,
): Readonly<Record<string, string>> {
  switch (notification.kind) {
    case 'activity':
      return {
        chore: choreNameIn(notification.chore, locale),
        actor: notification.actorName,
        points: String(notification.points),
      };
    case 'streak_nudge':
      return {
        chore: choreNameIn(notification.chore, locale),
        actor: notification.actorName,
        streak: String(notification.streakLength),
      };
    case 'pass':
      return {
        chore: choreNameIn(notification.chore, locale),
        actor: notification.actorName,
        cost: String(notification.cost),
      };
    case 'kudos':
      return {
        chore: choreNameIn(notification.chore, locale),
        actor: notification.actorName,
        emoji: notification.emoji,
      };
    case 'reminder':
      return { chore: choreNameIn(notification.chore, locale) };
    case 'plan':
      return {
        actor: notification.actorName,
        count: String(notification.count),
        ...(notification.chore === null ? {} : { chore: choreNameIn(notification.chore, locale) }),
      };
  }
}

function dataOf(notification: Notification): NotificationData {
  const base = { kind: notification.kind, householdId: notification.householdId };
  switch (notification.kind) {
    case 'activity':
    case 'streak_nudge':
    case 'kudos':
      return { ...base, choreId: notification.choreId, logId: notification.logId };
    case 'pass':
    case 'reminder':
      return { ...base, choreId: notification.choreId, taskId: notification.taskId };
    case 'plan':
      // Several chores at once: the tap opens Today, where all of them are.
      return base;
  }
}

/**
 * Turns something that happened into words one person will read, in their own
 * language, plus the ids the app needs to open the right screen on a tap (§5).
 */
export function composeNotification(
  notification: Notification,
  locale: string | null | undefined,
): ComposedNotification {
  const resolved = resolveLocale(locale);
  const copy = copyFor(resolved, keyOf(notification));
  const values = valuesOf(notification, resolved);

  return {
    title: fill(copy.title, values),
    body: fill(copy.body, values),
    data: dataOf(notification),
  };
}
