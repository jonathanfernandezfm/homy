import { parseNotificationIntent } from './notification-intent';

/**
 * Where somebody lands after a household has just been created or joined.
 *
 * Both screens are reached twice in the life of an account: once during
 * onboarding, when the next thing to do is the notification primer, and later
 * from the household switcher, when a *second* home is started or joined and
 * the primer was answered weeks ago. Asking it again would be the app
 * forgetting a conversation it has already had.
 *
 * The answer is worked out from the stored primer answer rather than from a
 * route parameter, because that answer already means exactly this: the primer
 * has nothing left to ask (`notification-intent.ts`). No flag has to be
 * threaded through two screens and a draft store to keep the two paths in step,
 * and a first-run person who somehow reaches "join" twice is handled by the
 * same rule.
 */

export type PostHouseholdDestination = '/notifications' | '/';

export function destinationAfterHousehold(
  storedIntent: string | null | undefined,
): PostHouseholdDestination {
  return parseNotificationIntent(storedIntent) === null ? '/notifications' : '/';
}
