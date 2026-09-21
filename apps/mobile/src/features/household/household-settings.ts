import { isLocalTime, isTimeZone, type LocalTime } from '@hofy/domain';

/**
 * The three things an owner may change about a household, checked before
 * anything is sent.
 *
 * Every rule here is the API's own rule, reached through the domain: the name
 * is `displayNameSchema` (trimmed, 1–40), the zone is `isTimeZone`, the time is
 * `isLocalTime`. Checking twice is not duplication — the server stays the
 * authority — it is the difference between "that is not a time zone Hofy knows"
 * under the field and a red apology after a round trip.
 *
 * The patch carries **only what moved**. `households.update` takes a partial
 * (`settingsSchema` on the router), and sending the unchanged timezone back
 * with a rename would be a write nobody asked for — harmless today, and exactly
 * the kind of thing that later overwrites a value another member changed while
 * this sheet was open.
 */

/** Matches `displayNameSchema` in `@hofy/domain`'s `householdInputSchema`. */
export const MAX_HOUSEHOLD_NAME_LENGTH = 40;

/** Long enough for `America/Argentina/Buenos_Aires` and then some. */
export const MAX_TIME_ZONE_LENGTH = 64;

export interface HouseholdSettingsForm {
  readonly name: string;
  readonly timezone: string;
  /** `HH:mm`, as typed. */
  readonly reminderTime: string;
}

export type HouseholdSettingsField = keyof HouseholdSettingsForm;

export type HouseholdSettingsProblem = 'nameRequired' | 'timezoneInvalid' | 'reminderInvalid';

export type HouseholdSettingsProblems = Readonly<
  Partial<Record<HouseholdSettingsField, HouseholdSettingsProblem>>
>;

export function settingsProblems(form: HouseholdSettingsForm): HouseholdSettingsProblems {
  const problems: Record<string, HouseholdSettingsProblem> = {};
  if (form.name.trim().length === 0) problems.name = 'nameRequired';
  if (!isTimeZone(form.timezone.trim())) problems.timezone = 'timezoneInvalid';
  if (!isLocalTime(form.reminderTime.trim())) problems.reminderTime = 'reminderInvalid';
  return problems;
}

export function hasSettingsProblem(problems: HouseholdSettingsProblems): boolean {
  return Object.keys(problems).length > 0;
}

/** What `households.update` should receive, or `null` when nothing moved. */
export interface HouseholdSettingsPatch {
  readonly name?: string;
  readonly timezone?: string;
  readonly defaultReminderTime?: LocalTime;
}

export function settingsPatch(
  form: HouseholdSettingsForm,
  current: HouseholdSettingsForm,
): HouseholdSettingsPatch | null {
  const name = form.name.trim();
  const timezone = form.timezone.trim();
  const reminderTime = form.reminderTime.trim();

  const patch: {
    name?: string;
    timezone?: string;
    defaultReminderTime?: LocalTime;
  } = {};
  if (name !== current.name.trim()) patch.name = name;
  if (timezone !== current.timezone.trim()) patch.timezone = timezone;
  if (reminderTime !== current.reminderTime.trim()) patch.defaultReminderTime = reminderTime;

  return Object.keys(patch).length === 0 ? null : patch;
}
