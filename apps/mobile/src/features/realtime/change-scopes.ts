import type { ChangeScope } from '@homy/api/router';

/**
 * What a live change signal means for this app's cache: which queries to
 * refetch when `realtime.events` says a family of household data moved.
 *
 * The server names *what changed* (`ChangeScope`); only the app knows which of
 * its screens draw that data, so the translation lives here. It is kept pure —
 * dotted procedure paths rather than the tRPC proxies — so the mapping can be
 * tested without a client, and `use-live-household.ts` turns each path into a
 * `pathFilter()` exactly the way `use-logger.ts` refreshes after a log.
 */

/**
 * Every query that shows household data somebody else can change. The order is
 * the order refetches are issued in, nothing more.
 *
 * `notifications.getPrefs` is deliberately absent: it is this member's own
 * setting, and nobody else can change it.
 */
export const LIVE_QUERY_PATHS = [
  'households.get',
  'households.list',
  'households.members',
  'me.get',
  'chores.list',
  'chores.listArchived',
  'chores.get',
  'tasks.list',
  'points.balances',
  'points.ledger',
  'activity.feed',
  'stats.summary',
] as const;

export type LiveQueryPath = (typeof LIVE_QUERY_PATHS)[number];

/**
 * A `Record` over `ChangeScope` on purpose: a scope the API adds later is a type
 * error here until somebody decides which screens it refreshes, rather than a
 * signal the app silently ignores.
 */
export const QUERY_PATHS_BY_SCOPE: Readonly<Record<ChangeScope, readonly LiveQueryPath[]>> = {
  // The name, timezone and invite code on the household screen, and the name
  // in the switcher.
  household: ['households.get', 'households.list'],
  // The detail screen and the archive show the same chores the list does.
  chores: ['chores.list', 'chores.listArchived', 'chores.get'],
  tasks: ['tasks.list'],
  points: ['points.balances', 'points.ledger'],
  // The roster, the member count on the household and in the switcher, and
  // this person's own profile when they edited it on another device.
  members: ['households.members', 'households.get', 'households.list', 'me.get'],
  activity: ['activity.feed'],
  stats: ['stats.summary'],
};

/**
 * The queries a signal touches, once each, in `LIVE_QUERY_PATHS` order.
 *
 * A scope this build does not know refetches everything: the API ships
 * independently of the app, so a newer server can name one before an installed
 * build has heard of it, and a refetch too many beats a screen left stale.
 */
export function queryPathsFor(scopes: readonly ChangeScope[]): LiveQueryPath[] {
  const touched = new Set(
    scopes.flatMap(
      (scope): readonly LiveQueryPath[] => QUERY_PATHS_BY_SCOPE[scope] ?? LIVE_QUERY_PATHS,
    ),
  );
  return LIVE_QUERY_PATHS.filter((path) => touched.has(path));
}
