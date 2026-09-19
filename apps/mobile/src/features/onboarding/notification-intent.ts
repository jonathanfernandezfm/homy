/**
 * What somebody answered when Homy asked about nudges, before the operating
 * system ever asks.
 *
 * The primer is the in-app question ("want a gentle nudge?"); the OS permission
 * dialog and the push token are T12's. The order is the whole point: the system
 * prompt can only be shown once, so asking in the app first means a "not now"
 * costs nothing and can be revisited from settings, where a denied system
 * permission cannot.
 *
 * The answer is stored under `notificationPrimerSeen` (see `lib/storage.ts`) so
 * T12 knows whether to request the permission on the next launch, and so the
 * primer is never shown twice.
 */

export const NOTIFICATION_INTENTS = ['accepted', 'declined'] as const;
export type NotificationIntent = (typeof NOTIFICATION_INTENTS)[number];

/**
 * Reads the stored answer. Anything unrecognised — a value written by an older
 * build, a half-finished write — is `null`, which means "ask again": a
 * re-shown primer is a small annoyance, a silently skipped one loses the person
 * their notifications forever.
 */
export function parseNotificationIntent(
  stored: string | null | undefined,
): NotificationIntent | null {
  return NOTIFICATION_INTENTS.find((intent) => intent === stored) ?? null;
}

/**
 * Whether the primer has anything left to ask. T12 is its consumer: it reads
 * the stored answer on launch to decide between requesting the OS permission,
 * showing the primer again, and doing nothing.
 */
export function shouldAskAboutNotifications(stored: string | null | undefined): boolean {
  return parseNotificationIntent(stored) === null;
}
