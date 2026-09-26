import type { DomainEvent, HouseholdEditSubject } from '../../platform/events.js';

/**
 * The families of data a client may be holding for a household, named by what
 * it would have to refetch rather than by what happened. Deliberately coarse:
 * the app maps each one to its own queries, and a refetch too many costs far
 * less than a screen left stale.
 */
export const CHANGE_SCOPES = [
  'household',
  'chores',
  'tasks',
  'points',
  'members',
  'activity',
  'stats',
] as const;

export type ChangeScope = (typeof CHANGE_SCOPES)[number];

/**
 * "Something you are showing for this household changed." A signal, never the
 * data: the server stays the only source of truth and the client refetches
 * through the same guarded queries it always uses.
 */
export interface ChangeSignal {
  readonly householdId: string;
  /** In `CHANGE_SCOPES` order, without repeats. */
  readonly scopes: readonly ChangeScope[];
}

/** A log moves a task, a chore's last log, a balance, the feed and the stats. */
const LOG_SCOPES: readonly ChangeScope[] = [
  'chores',
  'tasks',
  'points',
  'members',
  'activity',
  'stats',
];

const EDIT_SCOPES: Readonly<Record<HouseholdEditSubject, readonly ChangeScope[]>> = {
  // Chore names are shown in tasks, the ledger, the feed and the stats.
  chore: ['chores', 'tasks', 'points', 'activity', 'stats'],
  // A new timezone moves "today" for the task list and the stats week.
  settings: ['household', 'tasks', 'stats'],
  invite_code: ['household'],
  // The member count, the roster, and every list that filters by who is in.
  membership: ['household', 'tasks', 'points', 'members', 'stats'],
  // Names and avatars are drawn from the member everywhere they appear.
  member_profile: ['tasks', 'points', 'members', 'activity', 'stats'],
  reaction: ['activity'],
};

/** Scopes of each kind of event, so a new kind cannot be forgotten here. */
function scopesOf(event: DomainEvent): readonly ChangeScope[] {
  switch (event.type) {
    case 'chore_logged':
    case 'log_undone':
      return LOG_SCOPES;
    case 'task_passed':
      // A pass is paid for in points and shows in the feed and the stats.
      return ['tasks', 'points', 'members', 'activity', 'stats'];
    case 'reaction_added':
      return ['activity'];
    case 'day_planned':
      return ['tasks'];
    case 'household_edited':
      return EDIT_SCOPES[event.subject];
  }
}

/** Puts scopes in their canonical order, dropping repeats. */
export function orderScopes(scopes: Iterable<ChangeScope>): ChangeScope[] {
  const present = new Set(scopes);
  return CHANGE_SCOPES.filter((scope) => present.has(scope));
}

export function changeSignalOf(event: DomainEvent): ChangeSignal {
  return { householdId: event.householdId, scopes: orderScopes(scopesOf(event)) };
}
