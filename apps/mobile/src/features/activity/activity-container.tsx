import type { ReactionEmoji } from '@homy/domain';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { type ReactElement, useCallback, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { translateChoreName } from '../../lib/i18n/chore-name';
import { dayHeadingLabel } from '../../lib/i18n/dates';
import { errorMessageForReason } from '../../lib/i18n/errors';
import { useLocalToday } from '../../lib/local-today';
import { reasonOf, useTRPC } from '../../lib/trpc';
import { useActiveHouseholdId } from '../../state/household-store';
import { useGateReady } from '../session/gate-ready';
import {
  ActivityView,
  type FeedDayModel,
  type FeedEntryModel,
  type FeedState,
} from './activity-view';
import {
  entryReadout,
  entryTimeLabel,
  kudosCountLabel,
  kudosOptions,
  logMetaLabel,
  passMetaLabel,
  sourceLabel,
} from './feed-labels';
import { applyReactionsToPages, feedRows, groupFeedByDay, reactionSummaryOf } from './feed-model';
import {
  effectiveReaction,
  failKudos,
  NO_REACTION_DRAFTS,
  type ReactionDrafts,
  type ReactionRequest,
  settleKudos,
  tapKudos,
} from './reaction-drafts';

/**
 * The activity feed: what the house has been doing, who to thank for it, and —
 * for your own entries, inside the API's day-long window — the way to take one
 * back (spec §3.1; T9 left this half of undo to T11).
 *
 * Two queries, both gated on `useGateReady()` (T8 convention), and two
 * mutations that behave very differently on purpose:
 *
 * - **Kudos are optimistic and coalesced.** The rules are in
 *   `reaction-drafts.ts`; this file holds the drafts and drains one request
 *   queue per entry, so a burst of taps is one call and then at most one more
 *   carrying whatever the finger last asked for. The answer is written straight
 *   into the cached pages rather than invalidating the feed — re-fetching every
 *   page that has been scrolled through, for one emoji, would be absurd.
 * - **Undo is not optimistic.** It moves points, reopens a task and can be
 *   refused four different ways (`undo_window_expired`, `already_undone`,
 *   `undo_would_overdraw`, `not_owner`). Drawing it as done before the server
 *   agrees would mean drawing it undone again a moment later, in the one place
 *   where the reader is watching the points.
 */
export function ActivityContainer(): ReactElement {
  const { t } = useTranslation();
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const ready = useGateReady();
  const householdId = useActiveHouseholdId();

  const enabled = ready && householdId !== null;
  /** Never reaches the server: `enabled` is false in exactly the empty case. */
  const scope = useMemo(() => ({ householdId: householdId ?? '' }), [householdId]);

  const household = useQuery({ ...trpc.households.get.queryOptions(scope), enabled });
  const feed = useInfiniteQuery({
    ...trpc.activity.feed.infiniteQueryOptions(scope, {
      getNextPageParam: (page) => page.nextCursor,
    }),
    enabled,
  });

  const feedKey = useMemo(() => trpc.activity.feed.infiniteQueryKey(scope), [scope, trpc]);

  const [notice, setNotice] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [undoing, setUndoing] = useState<string | null>(null);

  /**
   * The drafts live in a ref as well as in state: every transition is computed
   * from the *current* value rather than from the one this render closed over,
   * which is what keeps three taps in one frame from collapsing into one (the
   * functional-updater rule T10 arrived at, taken one step further because the
   * transition also decides whether to send a request).
   */
  const draftsRef = useRef<ReactionDrafts>(NO_REACTION_DRAFTS);
  const [drafts, setDrafts] = useState<ReactionDrafts>(NO_REACTION_DRAFTS);
  const putDrafts = useCallback((next: ReactionDrafts): void => {
    draftsRef.current = next;
    setDrafts(next);
  }, []);

  const react = useMutation(trpc.activity.react.mutationOptions());
  const undo = useMutation(trpc.tracking.undo.mutationOptions());

  /**
   * Sends one request, then keeps sending while the reader's wish has moved on
   * since the last one left. A loop rather than a recursive callback, so there
   * is exactly one drain per entry and it is obvious where it ends.
   */
  const drainKudos = useCallback(
    async (logId: string, first: ReactionRequest): Promise<void> => {
      let request: ReactionRequest | null = first;
      while (request !== null) {
        try {
          const answer = await react.mutateAsync({ logId: request.logId, emoji: request.emoji });
          queryClient.setQueryData(feedKey, (current) =>
            current === undefined
              ? current
              : applyReactionsToPages(current, answer.logId, answer.reactions),
          );
          const settled = settleKudos(draftsRef.current, logId);
          putDrafts(settled.drafts);
          request = settled.request;
        } catch (error) {
          putDrafts(failKudos(draftsRef.current, logId));
          setNotice(
            reasonOf(error) === null
              ? t('activity.kudosFailed')
              : errorMessageForReason(t, reasonOf(error)),
          );
          request = null;
        }
      }
    },
    [feedKey, putDrafts, queryClient, react, t],
  );

  const onKudos = useCallback(
    (logId: string, emoji: ReactionEmoji, serverEmoji: ReactionEmoji | null): void => {
      setNotice(null);
      const result = tapKudos(draftsRef.current, { logId, emoji, serverEmoji });
      putDrafts(result.drafts);
      // `null` means a drain is already running for this entry and will pick
      // the new wish up when its outstanding call answers.
      if (result.request !== null) void drainKudos(logId, result.request);
    },
    [drainKudos, putDrafts],
  );

  /** Held from the tap to the answer, so a second tap sends nothing (T9's rule). */
  const undoInFlight = useRef(false);

  const onUndo = useCallback(
    (logId: string): void => {
      if (undoInFlight.current) return;
      undoInFlight.current = true;
      setNotice(null);
      setConfirmation(null);
      setUndoing(logId);

      void (async () => {
        try {
          await undo.mutateAsync({ logId });
          setConfirmation(t('activity.undone'));
          // An undo moves points, reopens a task and removes an entry (and a
          // log from Stats), so this is the one place the whole feed is worth
          // re-reading.
          await Promise.all([
            queryClient.invalidateQueries(trpc.activity.feed.pathFilter()),
            queryClient.invalidateQueries(trpc.tasks.list.pathFilter()),
            queryClient.invalidateQueries(trpc.chores.list.pathFilter()),
            queryClient.invalidateQueries(trpc.points.balances.pathFilter()),
            queryClient.invalidateQueries(trpc.stats.summary.pathFilter()),
          ]);
        } catch (error) {
          setNotice(errorMessageForReason(t, reasonOf(error)));
        } finally {
          undoInFlight.current = false;
          setUndoing(null);
        }
      })();
    },
    [
      queryClient,
      t,
      trpc.activity.feed,
      trpc.chores.list,
      trpc.points.balances,
      trpc.stats.summary,
      trpc.tasks.list,
      undo,
    ],
  );

  const onRefresh = useCallback((): void => {
    setRefreshing(true);
    setNotice(null);
    setConfirmation(null);
    void (async () => {
      try {
        await Promise.all([household.refetch(), feed.refetch()]);
      } finally {
        setRefreshing(false);
      }
    })();
  }, [feed, household]);

  const onRetry = useCallback((): void => {
    void household.refetch();
    void feed.refetch();
  }, [feed, household]);

  const memberId = household.data?.memberId ?? null;
  const timezone = household.data?.household.timezone ?? null;
  const today = useLocalToday(timezone, feed.dataUpdatedAt);
  const options = useMemo(() => kudosOptions(t), [t]);

  const days = useMemo((): readonly FeedDayModel[] => {
    if (timezone === null || today === null || feed.data === undefined) return [];

    // One reading of the clock for the whole list, so two entries a second
    // apart cannot end up described as "just now" and "1 min ago" at once.
    const now = new Date();
    const rows = feedRows(feed.data);

    return groupFeedByDay(rows, timezone).map((group) => ({
      key: group.day,
      heading: dayHeadingLabel(t, group.day, today),
      entries: group.rows.map((row): FeedEntryModel => {
        const isMine = row.member.id === memberId;
        const choreName = translateChoreName(t, row.chore.name);
        const time = entryTimeLabel(t, row.occurredAt, now, timezone);

        if (row.kind === 'pass') {
          const meta = passMetaLabel(t, {
            name: row.member.name,
            isMine,
            toName: row.to?.name ?? null,
            time,
          });
          const pointsLabel = t('activity.passCost', { count: row.cost });
          return {
            key: row.id,
            iconKey: row.chore.iconKey,
            choreName,
            meta,
            source: t('activity.passLabel'),
            points: -row.cost,
            pointsLabel,
            readout: entryReadout({ choreName, meta, points: pointsLabel, kudos: '' }),
            kudos: null,
            undo: null,
          };
        }

        const meta = logMetaLabel(t, { name: row.member.name, isMine, time });
        const earned = row.points + row.passBonus;
        const pointsLabel = t('common.points', { count: earned });
        const server = reactionSummaryOf(row.reactions, memberId);
        const mine = effectiveReaction(drafts, row.id, server.mine);

        // The counts are the server's, adjusted by whatever the reader has just
        // asked for and the server has not answered yet — otherwise a tap would
        // light a pill without moving the number beside it.
        const counts = projectCounts(server.byEmoji, server.mine, mine);
        const total = server.total - (server.mine === null ? 0 : 1) + (mine === null ? 0 : 1);

        return {
          key: row.id,
          iconKey: row.chore.iconKey,
          choreName,
          meta,
          source: sourceLabel(t, row.source),
          points: earned,
          pointsLabel,
          readout: entryReadout({
            choreName,
            meta,
            points: pointsLabel,
            kudos: kudosCountLabel(t, total),
          }),
          kudos: {
            options,
            counts,
            mine,
            canReact: memberId !== null && !isMine,
            summary: kudosCountLabel(t, total),
            addLabel: t('activity.kudos'),
            openLabel: t('activity.kudosOpen'),
            closeLabel: t('activity.kudosClose'),
            addHint: t('activity.kudosHint'),
            removeHint: t('activity.kudosRemoveHint'),
            onTap: (emoji: ReactionEmoji) => onKudos(row.id, emoji, server.mine),
          },
          undo: row.canUndo
            ? {
                label: t('common.undo'),
                hint: t('activity.undoHint'),
                busy: undoing === row.id,
                onUndo: () => onUndo(row.id),
              }
            : null,
        };
      }),
    }));
  }, [drafts, feed.data, memberId, onKudos, onUndo, options, t, timezone, today, undoing]);

  const state: FeedState =
    feed.data !== undefined && timezone !== null
      ? 'ready'
      : feed.isError || household.isError
        ? 'error'
        : 'loading';

  return (
    <ActivityView
      state={state}
      days={days}
      notice={notice}
      confirmation={confirmation}
      hasMore={feed.hasNextPage}
      loadingMore={feed.isFetchingNextPage}
      refreshing={refreshing}
      onLoadMore={() => void feed.fetchNextPage()}
      onRefresh={onRefresh}
      onRetry={onRetry}
    />
  );
}

/**
 * The server's counts with the reader's own pending change folded in.
 *
 * Kept next to the container rather than in `feed-model.ts` because it is not a
 * rule about the feed — it is the arithmetic that makes an optimistic pill and
 * the number beside it agree while a request is in the air.
 */
function projectCounts(
  counts: readonly { emoji: ReactionEmoji; count: number }[],
  serverMine: ReactionEmoji | null,
  mine: ReactionEmoji | null,
): readonly { emoji: ReactionEmoji; count: number }[] {
  if (serverMine === mine) return counts;

  const adjusted = new Map(counts.map((entry) => [entry.emoji, entry.count]));
  if (serverMine !== null) adjusted.set(serverMine, (adjusted.get(serverMine) ?? 1) - 1);
  if (mine !== null) adjusted.set(mine, (adjusted.get(mine) ?? 0) + 1);

  const order = counts.map((entry) => entry.emoji);
  if (mine !== null && !order.includes(mine)) order.push(mine);

  return order.flatMap((emoji) => {
    const count = adjusted.get(emoji) ?? 0;
    return count > 0 ? [{ emoji, count }] : [];
  });
}
