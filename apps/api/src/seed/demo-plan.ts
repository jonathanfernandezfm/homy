import type {
  Assignment,
  AvatarKey,
  ChoreArea,
  IconKey,
  LocalTime,
  MemberColor,
  Recurrence,
} from '@homy/domain';

export type PersonKey = 'ana' | 'luis' | 'mia';

export interface DemoPerson {
  readonly key: PersonKey;
  readonly name: string;
  readonly email: string;
  /** Ana reads Homy in Spanish; the other two in English. */
  readonly locale: 'en' | 'es';
  readonly avatarKey: AvatarKey;
  readonly avatarColor: MemberColor;
}

export const DEMO_PEOPLE: readonly [DemoPerson, DemoPerson, DemoPerson] = [
  {
    key: 'ana',
    name: 'Ana',
    email: 'ana@homy.test',
    locale: 'es',
    avatarKey: 'cat',
    avatarColor: '#6E8740',
  },
  {
    key: 'luis',
    name: 'Luis',
    email: 'luis@homy.test',
    locale: 'en',
    avatarKey: 'fox',
    avatarColor: '#3A7B7E',
  },
  {
    key: 'mia',
    name: 'Mia',
    email: 'mia@homy.test',
    locale: 'en',
    avatarKey: 'owl',
    avatarColor: '#E39A3B',
  },
];

/** Membership ids, filled in once the three of them are in the household. */
export type MemberIds = Readonly<Record<PersonKey, string>>;

export interface CustomChoreSpec {
  readonly name: string;
  readonly iconKey: IconKey;
  readonly area: ChoreArea;
  readonly points: number;
}

export interface ChorePlan {
  /** Catalog key, or the name of a custom chore when `custom` is set. */
  readonly key: string;
  readonly custom?: CustomChoreSpec;
  readonly recurrence: Recurrence | null;
  readonly assignment: (ids: MemberIds) => Assignment;
  readonly reminderTime?: LocalTime;
  readonly favorite?: boolean;
  /** How likely it is to actually get done on a day it is due. */
  readonly diligence: number;
  /**
   * Who tends to do it when nobody is assigned. Ana is heaviest everywhere,
   * which is the whole point of a fairness demo.
   */
  readonly volunteers?: readonly (readonly [PersonKey, number])[];
  /** Left alone for this many days at the end, so it shows up overdue today. */
  readonly neglectedForDays?: number;
}

/**
 * Who tends to step in when nobody is assigned, or when the person whose turn
 * it is does not get round to it. Ana carries the household — that imbalance is
 * the whole reason the fairness screen exists, so the fixture has to show it.
 */
export const DEFAULT_VOLUNTEERS: readonly (readonly [PersonKey, number])[] = [
  ['ana', 6],
  ['luis', 3],
  ['mia', 2],
];

const EVERYONE = DEFAULT_VOLUNTEERS;

/** The twelve starter chores the demo household picks during onboarding. */
export const DEMO_CATALOG_KEYS: readonly string[] = [
  'wash-dishes',
  'cook-dinner',
  'wipe-table',
  'take-out-trash',
  'run-laundry',
  'hang-laundry',
  'sweep-floors',
  'vacuum-floors',
  'clean-toilet',
  'water-plants',
  'feed-pets',
  'buy-groceries',
];

/** The chore whose last four logs are scripted, so a streak is always on show. */
export const STREAK_CHORE_KEY = 'water-plants';
/** The rotating chore the scripted passes are taken from. */
export const PASS_CHORE_KEY = 'wash-dishes';
/** A chore with no schedule at all, used for the scripted undos and quick logs. */
export const QUICK_CHORE_KEY = 'wipe-table';

export const DEMO_CHORE_PLANS: readonly ChorePlan[] = [
  {
    key: 'wash-dishes',
    recurrence: { kind: 'interval', everyDays: 1 },
    assignment: (ids) => ({
      mode: 'rotate',
      memberIds: [ids.ana, ids.luis, ids.mia],
      period: 'occurrence',
    }),
    favorite: true,
    diligence: 0.9,
  },
  {
    key: 'cook-dinner',
    recurrence: { kind: 'interval', everyDays: 1 },
    // Mia does not cook; the other two take a week each in turn.
    assignment: (ids) => ({
      mode: 'rotate',
      memberIds: [ids.ana, ids.luis],
      period: 'week',
    }),
    favorite: true,
    diligence: 0.85,
  },
  {
    key: 'wipe-table',
    recurrence: null,
    assignment: () => ({ mode: 'anyone' }),
    favorite: true,
    diligence: 0.35,
    volunteers: EVERYONE,
  },
  {
    key: 'take-out-trash',
    // Mondays and Thursdays.
    recurrence: { kind: 'weekly', weekdays: [1, 4] },
    assignment: (ids) => ({
      mode: 'rotate',
      memberIds: [ids.luis, ids.mia],
      period: 'occurrence',
    }),
    diligence: 0.8,
    neglectedForDays: 6,
  },
  {
    key: 'run-laundry',
    recurrence: { kind: 'interval', everyDays: 3 },
    assignment: (ids) => ({ mode: 'fixed', memberId: ids.ana }),
    reminderTime: '19:00',
    diligence: 0.85,
  },
  {
    key: 'hang-laundry',
    recurrence: null,
    assignment: () => ({ mode: 'anyone' }),
    diligence: 0.3,
    volunteers: EVERYONE,
  },
  {
    key: 'sweep-floors',
    // Tuesdays and Saturdays.
    recurrence: { kind: 'weekly', weekdays: [2, 6] },
    assignment: () => ({ mode: 'anyone' }),
    diligence: 0.75,
    volunteers: EVERYONE,
    neglectedForDays: 6,
  },
  {
    key: 'vacuum-floors',
    recurrence: { kind: 'weekly', weekdays: [6] },
    assignment: (ids) => ({ mode: 'fixed', memberId: ids.mia }),
    diligence: 0.6,
  },
  {
    key: 'clean-toilet',
    recurrence: { kind: 'weekly', weekdays: [7] },
    assignment: (ids) => ({
      mode: 'rotate',
      memberIds: [ids.ana, ids.luis],
      period: 'occurrence',
    }),
    diligence: 0.8,
    neglectedForDays: 9,
  },
  {
    key: STREAK_CHORE_KEY,
    recurrence: { kind: 'interval', everyDays: 2 },
    assignment: () => ({ mode: 'anyone' }),
    favorite: true,
    diligence: 0.8,
    volunteers: EVERYONE,
  },
  {
    key: 'feed-pets',
    recurrence: { kind: 'interval', everyDays: 1 },
    assignment: (ids) => ({ mode: 'fixed', memberId: ids.ana }),
    reminderTime: '08:00',
    diligence: 0.95,
  },
  {
    key: 'buy-groceries',
    recurrence: { kind: 'weekly', weekdays: [3] },
    assignment: (ids) => ({ mode: 'fixed', memberId: ids.ana }),
    diligence: 0.85,
  },
  {
    key: 'Refill the water filter',
    custom: { name: 'Refill the water filter', iconKey: 'bottle', area: 'kitchen', points: 5 },
    recurrence: { kind: 'interval', everyDays: 3 },
    assignment: (ids) => ({
      mode: 'rotate',
      memberIds: [ids.luis, ids.mia],
      period: 'week',
    }),
    diligence: 0.7,
  },
  {
    key: 'Change the bed sheets',
    custom: { name: 'Change the bed sheets', iconKey: 'bed', area: 'cleaning', points: 15 },
    recurrence: { kind: 'monthly', dayOfMonth: 1 },
    assignment: (ids) => ({ mode: 'fixed', memberId: ids.ana }),
    diligence: 0.9,
  },
];

/**
 * The scripted tail of the streak chore: one log by Ana and then four by Mia,
 * so `currentStreak` reads exactly four however the random days before it fell.
 */
export const STREAK_SCRIPT: readonly (readonly [daysAgo: number, who: PersonKey])[] = [
  [8, 'ana'],
  [6, 'mia'],
  [4, 'mia'],
  [2, 'mia'],
  [0, 'mia'],
];

/** Days before today on which somebody tries to hand their turn on. */
export const PASS_DAYS_AGO: readonly number[] = [40, 26, 14];
/** Days before today on which somebody logs a chore and takes it straight back. */
export const UNDO_DAYS_AGO: readonly number[] = [30, 12];
