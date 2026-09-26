import type { ReactionEmoji } from '@homy/domain';
import { requireActiveMember } from '../../households/application/require-member.js';
import type { AppDeps } from '../../platform/deps.js';
import { badRequest, notFound } from '../../platform/errors.js';
import type { ReactionAddedEvent } from '../../platform/events.js';
import { publishEdit, publishEvent } from '../../platform/events.js';
import type { FeedReaction } from './list-feed.js';

export interface ReactToLogInput {
  readonly logId: string;
  readonly userId: string;
  /** `null` takes the caller's kudos back. */
  readonly emoji: ReactionEmoji | null;
}

export interface ReactToLogResult {
  readonly logId: string;
  /** Every reaction on the log afterwards, so the feed row can be redrawn. */
  readonly reactions: readonly FeedReaction[];
}

/**
 * Kudos: one small, warm emoji per member per log.
 *
 * The log id is all the caller gives, so the log is read once without a lock to
 * learn which household it belongs to, membership is proven, and only then is
 * the row locked and re-read. That single lock sits at `chore_log` in the global
 * order (household → membership → chore → chore_log → task, spec §9) and is the
 * only one this use-case takes, so it cannot deadlock with anything: a concurrent
 * undo of the same log queues up behind it rather than racing it.
 */
export async function reactToLog(deps: AppDeps, input: ReactToLogInput): Promise<ReactToLogResult> {
  const outcome = await deps.transaction(async (repos) => {
    const found = await repos.logs.findById(input.logId);
    if (found === null) throw notFound('log_not_found');
    const member = await requireActiveMember(
      repos,
      found.householdId,
      input.userId,
      'log_not_found',
    );

    const log = await repos.logs.lockById(input.logId);
    if (log === null) throw notFound('log_not_found');
    // An undone log is gone from the feed, so there is nothing left to cheer.
    if (log.undoneAt !== null) throw badRequest('log_undone');

    const existing = await repos.reactions.findByLogAndMember(log.id, member.id);
    let added = false;
    let changed = false;
    if (input.emoji === null) {
      if (existing !== null) {
        await repos.reactions.deleteById(existing.id);
        changed = true;
      }
    } else if (existing === null) {
      await repos.reactions.insert({
        id: deps.ids.next(),
        logId: log.id,
        memberId: member.id,
        emoji: input.emoji,
        createdAt: deps.clock.now(),
      });
      added = true;
    } else if (existing.emoji !== input.emoji) {
      // Changing your mind about which emoji is not a second round of kudos.
      await repos.reactions.updateEmoji(existing.id, input.emoji);
      changed = true;
    }

    const reactions = await repos.reactions.listForLogs([log.id]);
    const event: ReactionAddedEvent | null =
      added && input.emoji !== null
        ? {
            type: 'reaction_added',
            householdId: log.householdId,
            choreId: log.choreId,
            logId: log.id,
            authorMemberId: log.memberId,
            reactorMemberId: member.id,
            emoji: input.emoji,
            reactedAt: deps.clock.now(),
          }
        : null;

    return {
      result: {
        logId: log.id,
        reactions: reactions.map((entry) => ({ emoji: entry.emoji, memberId: entry.memberId })),
      },
      event,
      // Not news for anybody's phone, but the feed on every screen shows it.
      editedIn: changed ? log.householdId : null,
    };
  });

  if (outcome.event !== null) await publishEvent(deps.events, outcome.event);
  if (outcome.editedIn !== null) await publishEdit(deps.events, outcome.editedIn, 'reaction');
  return outcome.result;
}
