import type { ChangeScope } from '@homy/api/router';
import { describe, expect, it } from 'vitest';
import {
  LIVE_QUERY_PATHS,
  type LiveQueryPath,
  QUERY_PATHS_BY_SCOPE,
  queryPathsFor,
} from '../src/features/realtime/change-scopes';

/**
 * What a live signal refetches. The type already forces every scope to have an
 * entry; these pin down that each entry reaches the screens showing that data,
 * and that nothing a signal can touch is left out of the catch-up.
 */

const SCOPES = Object.keys(QUERY_PATHS_BY_SCOPE) as ChangeScope[];

describe('QUERY_PATHS_BY_SCOPE', () => {
  it('refetches at least one query for every scope', () => {
    for (const scope of SCOPES) {
      expect(QUERY_PATHS_BY_SCOPE[scope].length, scope).toBeGreaterThan(0);
    }
  });

  it('reaches every live query from some scope, so none is only refreshed by a catch-up', () => {
    const reached = new Set(SCOPES.flatMap((scope) => QUERY_PATHS_BY_SCOPE[scope]));
    expect([...reached].sort()).toEqual([...LIVE_QUERY_PATHS].sort());
  });

  it.each<[ChangeScope, readonly LiveQueryPath[]]>([
    ['household', ['households.get', 'households.list']],
    ['chores', ['chores.list', 'chores.listArchived', 'chores.get']],
    ['tasks', ['tasks.list']],
    ['points', ['points.balances', 'points.ledger']],
    ['members', ['households.members', 'households.get', 'households.list', 'me.get']],
    ['activity', ['activity.feed']],
    ['stats', ['stats.summary']],
  ])('maps %s to the queries that show it', (scope, paths) => {
    expect([...QUERY_PATHS_BY_SCOPE[scope]].sort()).toEqual([...paths].sort());
  });
});

describe('queryPathsFor', () => {
  it('refetches Stats for a log, which is what left it stale before', () => {
    expect(queryPathsFor(['chores', 'tasks', 'points', 'members', 'activity', 'stats'])).toContain(
      'stats.summary',
    );
  });

  it('names each query once, in LIVE_QUERY_PATHS order, however many scopes share it', () => {
    expect(queryPathsFor(['members', 'household'])).toEqual([
      'households.get',
      'households.list',
      'households.members',
      'me.get',
    ]);
  });

  it('refetches nothing for no scopes', () => {
    expect(queryPathsFor([])).toEqual([]);
  });

  it('touches only the feed for a reaction', () => {
    expect(queryPathsFor(['activity'])).toEqual(['activity.feed']);
  });

  it('refetches everything for a scope a newer server added', () => {
    expect(queryPathsFor(['activity', 'weather' as ChangeScope])).toEqual([...LIVE_QUERY_PATHS]);
  });

  it('leaves out the member’s own notification settings, which nobody else can change', () => {
    expect(queryPathsFor(SCOPES)).not.toContain('notifications.getPrefs');
    expect(queryPathsFor(SCOPES)).toEqual([...LIVE_QUERY_PATHS]);
  });
});
