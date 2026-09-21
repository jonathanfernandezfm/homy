import {
  type Assignment,
  type ChoreArea,
  type ChoreInput,
  EFFORT_LEVELS,
  type Effort,
  type IconKey,
  isLocalTime,
  type LocalTime,
  pointsForEffort,
  type Recurrence,
  type RotationPeriod,
} from '@hofy/domain';

/**
 * The chore editor, as data.
 *
 * A `ChoreInput` is a discriminated union inside a discriminated union: a chore
 * either repeats or does not, and when it repeats it does so in one of three
 * incompatible ways. A form cannot be shaped like that. Somebody switching
 * "every 3 days" to "certain weekdays" and back expects the 3 to still be
 * there, and a union throws it away the moment the other branch is selected.
 *
 * So the form keeps every branch's answer side by side and narrows only at the
 * end (`toChoreInput`). Nothing here is React: this is the whole of the editor's
 * behaviour — defaults, what an existing chore becomes, what gets sent, and
 * what is wrong with it — and it is tested without rendering anything.
 */

export type RepeatKind = 'never' | 'interval' | 'weekly' | 'monthly';
export type AssignmentMode = Assignment['mode'];
export type MonthDay = number | 'last';

export interface ChoreForm {
  readonly name: string;
  readonly iconKey: IconKey;
  readonly area: ChoreArea;
  /** Effort, already converted (spec §3.1: 1→5, 2→10, 3→15, 4→20, 5→30). */
  readonly points: number;
  readonly repeat: RepeatKind;
  /** Kept across a switch to another repeat kind and back. */
  readonly everyDays: number;
  readonly weekdays: readonly number[];
  readonly dayOfMonth: MonthDay;
  readonly assignmentMode: AssignmentMode;
  readonly fixedMemberId: string | null;
  readonly rotationMemberIds: readonly string[];
  readonly rotationPeriod: RotationPeriod;
  readonly reminderTime: LocalTime | null;
}

/** Matches `NAME_MAX` in the domain's `displayNameSchema`. */
export const MAX_CHORE_NAME_LENGTH = 40;
/** The domain's `interval` bound, so the stepper cannot offer a refused number. */
export const MIN_EVERY_DAYS = 1;
export const MAX_EVERY_DAYS = 365;
export const MAX_DAY_OF_MONTH = 31;

/** ISO weekdays, Monday first — the order the picker draws them in. */
export const WEEKDAYS: readonly number[] = [1, 2, 3, 4, 5, 6, 7];

/** Effort 2 — a chore that takes a few minutes, which most of them do. */
const DEFAULT_EFFORT: Effort = 2;
/** A week is the interval somebody who says "it repeats" most often means. */
const DEFAULT_EVERY_DAYS = 7;

/**
 * A blank chore. "Repeat" opens on `never` because spec §6 wants it collapsed:
 * the shortest path through this screen is a name, an icon and Save.
 */
export function emptyChoreForm(): ChoreForm {
  return {
    name: '',
    iconKey: 'sparkle',
    area: 'cleaning',
    points: pointsForEffort(DEFAULT_EFFORT),
    repeat: 'never',
    everyDays: DEFAULT_EVERY_DAYS,
    weekdays: [1],
    dayOfMonth: 1,
    assignmentMode: 'anyone',
    fixedMemberId: null,
    rotationMemberIds: [],
    rotationPeriod: 'occurrence',
    reminderTime: null,
  };
}

/** The shape the editor needs out of a chore; a `ChoreRecord` satisfies it. */
export interface EditableChore {
  readonly name: string;
  readonly iconKey: IconKey;
  readonly area: ChoreArea;
  readonly points: number;
  readonly recurrence: Recurrence | null;
  readonly assignment: Assignment;
  readonly reminderTime: LocalTime | null;
}

/**
 * An existing chore, opened for editing. The branches it does not use keep
 * their defaults, so switching to one of them lands on something sensible
 * rather than on an empty weekday list.
 */
export function choreFormOf(chore: EditableChore, displayName: string = chore.name): ChoreForm {
  const blank = emptyChoreForm();
  const { recurrence, assignment } = chore;

  return {
    ...blank,
    // Catalog chores are stored as `chore.<key>` and must reach the field as
    // words (T7 convention). Editing one and saving turns it into a custom
    // chore named in the editor's language, which is the honest outcome: the
    // household chose different words for it.
    name: displayName,
    iconKey: chore.iconKey,
    area: chore.area,
    points: chore.points,
    reminderTime: chore.reminderTime,
    repeat: recurrence === null ? 'never' : recurrence.kind,
    everyDays: recurrence?.kind === 'interval' ? recurrence.everyDays : blank.everyDays,
    weekdays: recurrence?.kind === 'weekly' ? recurrence.weekdays : blank.weekdays,
    dayOfMonth: recurrence?.kind === 'monthly' ? recurrence.dayOfMonth : blank.dayOfMonth,
    assignmentMode: assignment.mode,
    fixedMemberId: assignment.mode === 'fixed' ? assignment.memberId : blank.fixedMemberId,
    rotationMemberIds:
      assignment.mode === 'rotate' ? assignment.memberIds : blank.rotationMemberIds,
    rotationPeriod: assignment.mode === 'rotate' ? assignment.period : blank.rotationPeriod,
  };
}

export function recurrenceOf(form: ChoreForm): Recurrence | null {
  switch (form.repeat) {
    case 'never':
      return null;
    case 'interval':
      return { kind: 'interval', everyDays: form.everyDays };
    case 'weekly':
      return { kind: 'weekly', weekdays: [...form.weekdays].sort((a, b) => a - b) };
    case 'monthly':
      return { kind: 'monthly', dayOfMonth: form.dayOfMonth };
  }
}

export function assignmentOf(form: ChoreForm): Assignment {
  if (form.assignmentMode === 'fixed' && form.fixedMemberId !== null) {
    return { mode: 'fixed', memberId: form.fixedMemberId };
  }
  if (form.assignmentMode === 'rotate' && form.rotationMemberIds.length > 0) {
    return { mode: 'rotate', memberIds: [...form.rotationMemberIds], period: form.rotationPeriod };
  }
  // An unfinished "one person" or "take turns" is refused by `choreFormProblems`
  // before it gets here; falling back to `anyone` rather than throwing keeps a
  // half-filled form previewable while it is being filled in.
  return { mode: 'anyone' };
}

/** The form as the API wants it. Only call it for a form with no problems. */
export function toChoreInput(form: ChoreForm): ChoreInput {
  return {
    name: form.name.trim(),
    iconKey: form.iconKey,
    area: form.area,
    points: form.points,
    recurrence: recurrenceOf(form),
    assignment: assignmentOf(form),
    reminderTime: form.reminderTime,
  };
}

/**
 * Field problems as keys under `chores.validation.*`, the same way
 * `credentials.ts` returns them: a key, never a sentence, so this module stays
 * free of i18next.
 */
export type ChoreFormProblem =
  | 'nameRequired'
  | 'nameTooLong'
  | 'weekdaysRequired'
  | 'personRequired'
  | 'rotationTooSmall'
  | 'reminderInvalid';

export interface ChoreFormProblems {
  readonly name: ChoreFormProblem | null;
  readonly repeat: ChoreFormProblem | null;
  readonly assignment: ChoreFormProblem | null;
  readonly reminder: ChoreFormProblem | null;
}

/** A rotation of one is a fixed assignment wearing a costume. */
const MIN_ROTATION_MEMBERS = 2;

export function choreFormProblems(form: ChoreForm): ChoreFormProblems {
  return {
    name: nameProblem(form.name),
    repeat: form.repeat === 'weekly' && form.weekdays.length === 0 ? 'weekdaysRequired' : null,
    assignment: assignmentProblem(form),
    reminder:
      form.reminderTime !== null && !isLocalTime(form.reminderTime) ? 'reminderInvalid' : null,
  };
}

function nameProblem(value: string): ChoreFormProblem | null {
  const name = value.trim();
  if (name.length === 0) return 'nameRequired';
  if (name.length > MAX_CHORE_NAME_LENGTH) return 'nameTooLong';
  return null;
}

function assignmentProblem(form: ChoreForm): ChoreFormProblem | null {
  if (form.assignmentMode === 'fixed' && form.fixedMemberId === null) return 'personRequired';
  if (form.assignmentMode === 'rotate' && form.rotationMemberIds.length < MIN_ROTATION_MEMBERS) {
    return 'rotationTooSmall';
  }
  return null;
}

export function hasChoreFormProblem(problems: ChoreFormProblems): boolean {
  return Object.values(problems).some((problem) => problem !== null);
}

/* ------------------------------------------------------------------ effort */

/**
 * Which of the five leaves a points value is, or `null` when it is none of
 * them. The editor only ever writes points from the table, but a chore seeded
 * or migrated with another value must not have it silently rewritten by the
 * first person who opens the screen: no leaf is lit, the number is shown as it
 * is, and it stays until somebody picks one.
 */
export function effortForPoints(points: number): Effort | null {
  return EFFORT_LEVELS.find((effort) => pointsForEffort(effort) === points) ?? null;
}

/* ---------------------------------------------------------------- updaters */

/** Adds or removes one ISO weekday, keeping the list in Monday-first order. */
export function toggleWeekday(weekdays: readonly number[], weekday: number): readonly number[] {
  const next = new Set(weekdays);
  if (next.has(weekday)) next.delete(weekday);
  else next.add(weekday);
  return WEEKDAYS.filter((day) => next.has(day));
}

/**
 * Adds or removes one member from the rotation, in the household's own member
 * order rather than in tap order — the rotation *is* that order, and a list
 * that reshuffles as it is built is impossible to reason about.
 */
export function toggleRotationMember(
  memberIds: readonly string[],
  memberId: string,
  order: readonly string[],
): readonly string[] {
  const next = new Set(memberIds);
  if (next.has(memberId)) next.delete(memberId);
  else next.add(memberId);
  return order.filter((id) => next.has(id));
}

/** Clamps a stepper into the domain's interval range. */
export function clampEveryDays(value: number): number {
  if (!Number.isFinite(value)) return MIN_EVERY_DAYS;
  return Math.min(MAX_EVERY_DAYS, Math.max(MIN_EVERY_DAYS, Math.round(value)));
}

/**
 * Drops members who are no longer in the household from an assignment the form
 * is holding. Somebody can leave while the editor is open, and saving a
 * rotation that names them is refused by the API with `invalid_assignment` —
 * a failure the reader cannot act on, because the person is not on screen to
 * be unticked.
 */
export function withActiveMembers(form: ChoreForm, activeIds: readonly string[]): ChoreForm {
  const active = new Set(activeIds);
  const fixedMemberId =
    form.fixedMemberId !== null && active.has(form.fixedMemberId) ? form.fixedMemberId : null;
  const rotationMemberIds = form.rotationMemberIds.filter((id) => active.has(id));
  if (
    fixedMemberId === form.fixedMemberId &&
    rotationMemberIds.length === form.rotationMemberIds.length
  ) {
    return form;
  }
  return { ...form, fixedMemberId, rotationMemberIds };
}
