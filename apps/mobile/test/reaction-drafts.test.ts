import { describe, expect, it } from 'vitest';
import {
  effectiveReaction,
  failKudos,
  isReactionPending,
  NO_REACTION_DRAFTS,
  type ReactionDrafts,
  settleKudos,
  tapKudos,
  toggledReaction,
} from '../src/features/activity/reaction-drafts';

const LOG = 'log-1';

describe('toggledReaction', () => {
  it('takes your thanks back when you tap the one you already left', () => {
    expect(toggledReaction('💚', '💚')).toBeNull();
  });

  it('replaces one emoji with another rather than adding a second', () => {
    expect(toggledReaction('💚', '🙌')).toBe('🙌');
  });

  it('leaves the tapped emoji when there was nothing there', () => {
    expect(toggledReaction(null, '🌿')).toBe('🌿');
  });
});

describe('effectiveReaction', () => {
  it('shows what the server holds while there is no draft', () => {
    expect(effectiveReaction(NO_REACTION_DRAFTS, LOG, '💚')).toBe('💚');
  });

  it('shows the draft the moment there is one', () => {
    const { drafts } = tapKudos(NO_REACTION_DRAFTS, {
      logId: LOG,
      emoji: '🙌',
      serverEmoji: null,
    });
    expect(effectiveReaction(drafts, LOG, null)).toBe('🙌');
  });

  it('keeps a draft of "none" rather than falling back to the server', () => {
    const { drafts } = tapKudos(NO_REACTION_DRAFTS, {
      logId: LOG,
      emoji: '💚',
      serverEmoji: '💚',
    });
    expect(effectiveReaction(drafts, LOG, '💚')).toBeNull();
  });
});

describe('tapKudos', () => {
  it('asks for a request on the first tap', () => {
    const result = tapKudos(NO_REACTION_DRAFTS, { logId: LOG, emoji: '💚', serverEmoji: null });
    expect(result.request).toEqual({ logId: LOG, emoji: '💚' });
    expect(isReactionPending(result.drafts, LOG)).toBe(true);
  });

  it('sends nothing for the taps that land while the first is travelling', () => {
    let drafts: ReactionDrafts = NO_REACTION_DRAFTS;
    const first = tapKudos(drafts, { logId: LOG, emoji: '💚', serverEmoji: null });
    drafts = first.drafts;
    const requests = [first.request];

    for (const emoji of ['🙌', '🌿', '✨'] as const) {
      const next = tapKudos(drafts, { logId: LOG, emoji, serverEmoji: null });
      drafts = next.drafts;
      requests.push(next.request);
    }

    expect(requests.filter((request) => request !== null)).toHaveLength(1);
    // The finger's last word is what is waiting to be sent.
    expect(effectiveReaction(drafts, LOG, null)).toBe('✨');
  });

  it('leaves other entries alone', () => {
    const { drafts } = tapKudos(NO_REACTION_DRAFTS, {
      logId: LOG,
      emoji: '💚',
      serverEmoji: null,
    });
    expect(effectiveReaction(drafts, 'log-2', '🌿')).toBe('🌿');
  });
});

describe('settleKudos', () => {
  it('drops the draft when the wish has not moved since it was sent', () => {
    const tapped = tapKudos(NO_REACTION_DRAFTS, { logId: LOG, emoji: '💚', serverEmoji: null });
    const settled = settleKudos(tapped.drafts, LOG);
    expect(settled.request).toBeNull();
    expect(settled.drafts[LOG]).toBeUndefined();
    // From here the server's own answer is what is drawn.
    expect(effectiveReaction(settled.drafts, LOG, '💚')).toBe('💚');
  });

  it('sends exactly one follow-up carrying the last wish of a tap burst', () => {
    let drafts = tapKudos(NO_REACTION_DRAFTS, {
      logId: LOG,
      emoji: '💚',
      serverEmoji: null,
    }).drafts;
    drafts = tapKudos(drafts, { logId: LOG, emoji: '🙌', serverEmoji: null }).drafts;
    drafts = tapKudos(drafts, { logId: LOG, emoji: '🐈', serverEmoji: null }).drafts;

    const settled = settleKudos(drafts, LOG);
    expect(settled.request).toEqual({ logId: LOG, emoji: '🐈' });

    // And that follow-up settles clean, because nothing moved while it travelled.
    expect(settleKudos(settled.drafts, LOG).request).toBeNull();
  });

  it('can send a removal as the follow-up', () => {
    let drafts = tapKudos(NO_REACTION_DRAFTS, {
      logId: LOG,
      emoji: '💚',
      serverEmoji: null,
    }).drafts;
    drafts = tapKudos(drafts, { logId: LOG, emoji: '💚', serverEmoji: null }).drafts;
    expect(settleKudos(drafts, LOG).request).toEqual({ logId: LOG, emoji: null });
  });

  it('does nothing for a log it has no draft for', () => {
    expect(settleKudos(NO_REACTION_DRAFTS, LOG)).toEqual({
      drafts: NO_REACTION_DRAFTS,
      request: null,
    });
  });
});

describe('failKudos', () => {
  it('puts the entry back to whatever the server holds', () => {
    const { drafts } = tapKudos(NO_REACTION_DRAFTS, {
      logId: LOG,
      emoji: '🙌',
      serverEmoji: '💚',
    });
    const rolled = failKudos(drafts, LOG);
    expect(effectiveReaction(rolled, LOG, '💚')).toBe('💚');
    expect(isReactionPending(rolled, LOG)).toBe(false);
  });

  it('drops a wish that was queued behind the failed request', () => {
    let drafts = tapKudos(NO_REACTION_DRAFTS, {
      logId: LOG,
      emoji: '🙌',
      serverEmoji: null,
    }).drafts;
    drafts = tapKudos(drafts, { logId: LOG, emoji: '🌿', serverEmoji: null }).drafts;
    const rolled = failKudos(drafts, LOG);
    expect(effectiveReaction(rolled, LOG, null)).toBeNull();
    expect(settleKudos(rolled, LOG).request).toBeNull();
  });

  it('leaves the drafts alone, by identity, when there is nothing to roll back', () => {
    expect(failKudos(NO_REACTION_DRAFTS, LOG)).toBe(NO_REACTION_DRAFTS);
  });
});
