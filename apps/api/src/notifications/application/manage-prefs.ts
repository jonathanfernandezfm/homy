import type { AppDeps } from '../../platform/deps.js';
import { notFound } from '../../platform/errors.js';
import type { NotificationPrefs } from './ports.js';

function prefsOf(recipient: NotificationPrefs): NotificationPrefs {
  return {
    notifyActivity: recipient.notifyActivity,
    notifyReminders: recipient.notifyReminders,
    notifyFairness: recipient.notifyFairness,
    notifyKudos: recipient.notifyKudos,
  };
}

export interface GetPrefsInput {
  readonly memberId: string;
}

/** The caller's own switches in one household; membership is proven upstream. */
export async function getPrefs(deps: AppDeps, input: GetPrefsInput): Promise<NotificationPrefs> {
  const recipient = await deps.repos.recipients.findByMemberId(input.memberId);
  if (recipient === null) throw notFound('member_not_found');
  return prefsOf(recipient);
}

export interface SetPrefsInput {
  readonly memberId: string;
  readonly patch: Partial<NotificationPrefs>;
}

export async function setPrefs(deps: AppDeps, input: SetPrefsInput): Promise<NotificationPrefs> {
  const updated = await deps.repos.recipients.updatePrefs(input.memberId, input.patch);
  if (updated === null) throw notFound('member_not_found');
  return prefsOf(updated);
}
