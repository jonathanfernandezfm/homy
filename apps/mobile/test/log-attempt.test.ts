import { describe, expect, it } from 'vitest';
import {
  beginAttempt,
  choreAttemptKey,
  completeAttempt,
  failAttempt,
  hiddenTaskIds,
  isChoreLogging,
  type LogAttempt,
  type LoggedAnswer,
  type LogOutcome,
  type LogTarget,
  outcomeOf,
  projectBalance,
  releaseAttempt,
  streakToShow,
  tokenAttemptKey,
  undoAttempt,
} from '../src/features/logging/log-attempt';
import { undoSecondsLeft } from '../src/features/logging/undo-window';

const CHORE = 'chore-dishes';
const TASK = 'task-dishes';

function target(overrides: Partial<LogTarget> = {}): LogTarget {
  return {
    key: choreAttemptKey(CHORE),
    choreId: CHORE,
    token: null,
    choreName: 'chore.wash-dishes',
    points: 10,
    taskId: TASK,
    source: 'app',
    ...overrides,
  };
}

function outcome(overrides: Partial<LogOutcome> = {}): LogOutcome {
  return {
    logId: 'log-1',
    choreName: 'chore.wash-dishes',
    pointsEarned: 10,
    passBonus: 0,
    balance: 110,
    streakLength: null,
    duplicate: false,
    answeredAt: 1_000,
    ...overrides,
  };
}

/** The state a tap leaves behind, for the assertions that start from one. */
function pending(): LogAttempt {
  const begun = beginAttempt(null, target(), 0);
  return begun.attempt;
}

describe('beginAttempt', () => {
  it('takes the slot when nothing is in flight', () => {
    const result = beginAttempt(null, target(), 500);
    expect(result.accepted).toBe(true);
    expect(result.attempt.status).toBe('pending');
    expect(result.attempt).toMatchObject({ startedAt: 500 });
  });

  it('refuses a second tap on the same tile and keeps the first attempt', () => {
    const first = beginAttempt(null, target(), 0).attempt;
    const second = beginAttempt(first, target(), 10);

    expect(second.accepted).toBe(false);
    expect(second.attempt).toBe(first);
  });

  it('refuses a third tap as well, however fast they arrive', () => {
    let attempt: LogAttempt | null = null;
    const accepted: boolean[] = [];
    for (const at of [0, 8, 16]) {
      const result = beginAttempt(attempt, target(), at);
      accepted.push(result.accepted);
      attempt = result.attempt;
    }
    expect(accepted).toEqual([true, false, false]);
  });

  it('refuses a different chore while one is still in flight', () => {
    const first = beginAttempt(null, target(), 0).attempt;
    const other = beginAttempt(
      first,
      target({ key: choreAttemptKey('chore-mop'), choreId: 'chore-mop' }),
      5,
    );

    expect(other.accepted).toBe(false);
    expect(other.attempt).toBe(first);
  });

  it('lets a settled attempt be replaced, including by the same chore again', () => {
    const done = completeAttempt(pending(), choreAttemptKey(CHORE), outcome());
    const again = beginAttempt(done, target(), 90_000);

    expect(again.accepted).toBe(true);
    expect(again.attempt.status).toBe('pending');
  });

  it('lets a failed attempt be tried again', () => {
    const failed = failAttempt(pending(), choreAttemptKey(CHORE), 'chore_archived');
    expect(beginAttempt(failed, target(), 1).accepted).toBe(true);
  });
});

describe('settling an attempt', () => {
  it('applies the answer that belongs to it', () => {
    const done = completeAttempt(pending(), choreAttemptKey(CHORE), outcome({ pointsEarned: 15 }));
    expect(done).toMatchObject({ status: 'done', outcome: { pointsEarned: 15 } });
  });

  it('ignores an answer meant for an attempt that is gone', () => {
    const current = pending();
    expect(completeAttempt(current, tokenAttemptKey('abc'), outcome())).toBe(current);
    expect(failAttempt(current, tokenAttemptKey('abc'), 'chore_not_found')).toBe(current);
  });

  it('ignores an answer once the attempt has already settled', () => {
    const done = completeAttempt(pending(), choreAttemptKey(CHORE), outcome());
    expect(failAttempt(done, choreAttemptKey(CHORE), 'chore_not_found')).toBe(done);
  });

  it('only undoes something that was actually logged', () => {
    const current = pending();
    expect(undoAttempt(current, choreAttemptKey(CHORE), 100)).toBe(current);

    const done = completeAttempt(current, choreAttemptKey(CHORE), outcome());
    const undone = undoAttempt(done, choreAttemptKey(CHORE), 100);
    expect(undone).toMatchObject({ status: 'undone', balance: 100 });
  });
});

describe('the optimistic picture', () => {
  it('hides the task while the log is in flight and once it has landed', () => {
    const inFlight = pending();
    expect(hiddenTaskIds(inFlight)).toEqual([TASK]);

    const done = completeAttempt(inFlight, choreAttemptKey(CHORE), outcome());
    expect(hiddenTaskIds(done)).toEqual([TASK]);
  });

  it('puts the task back when the call fails — that is the whole rollback', () => {
    const failed = failAttempt(pending(), choreAttemptKey(CHORE), 'chore_archived');
    expect(hiddenTaskIds(failed)).toEqual([]);
  });

  it('puts the task back when the log is undone', () => {
    const done = completeAttempt(pending(), choreAttemptKey(CHORE), outcome());
    const undone = undoAttempt(done, choreAttemptKey(CHORE), 100);
    expect(hiddenTaskIds(undone)).toEqual([]);
  });

  it('hides nothing for a sticker, which closed no task it knew about', () => {
    const scan = beginAttempt(
      null,
      target({
        key: tokenAttemptKey('abc'),
        choreId: null,
        token: 'abc',
        taskId: null,
        points: null,
      }),
      0,
    ).attempt;
    expect(hiddenTaskIds(scan)).toEqual([]);
  });

  it('adds the expected points while in flight and the real balance once known', () => {
    const inFlight = pending();
    expect(projectBalance(100, inFlight)).toBe(110);

    const done = completeAttempt(inFlight, choreAttemptKey(CHORE), outcome({ balance: 125 }));
    // The API's number wins: it already counted a pass bonus nothing here could
    // have predicted.
    expect(projectBalance(100, done)).toBe(125);
  });

  it('rolls the balance back to the query on failure', () => {
    const failed = failAttempt(pending(), choreAttemptKey(CHORE), 'chore_archived');
    expect(projectBalance(100, failed)).toBe(100);
  });

  it('shows the balance the undo left behind', () => {
    const done = completeAttempt(pending(), choreAttemptKey(CHORE), outcome({ balance: 125 }));
    expect(projectBalance(100, undoAttempt(done, choreAttemptKey(CHORE), 99))).toBe(99);
  });

  it('invents no balance before one is known', () => {
    expect(projectBalance(null, null)).toBeNull();
    expect(projectBalance(null, pending())).toBeNull();
  });

  it('marks only the tile that was tapped as busy', () => {
    const inFlight = pending();
    expect(isChoreLogging(inFlight, CHORE)).toBe(true);
    expect(isChoreLogging(inFlight, 'chore-mop')).toBe(false);

    const done = completeAttempt(inFlight, choreAttemptKey(CHORE), outcome());
    expect(isChoreLogging(done, CHORE)).toBe(false);
    expect(isChoreLogging(null, CHORE)).toBe(false);
  });
});

describe('streakToShow', () => {
  it('shows a run of two or more that belongs to the reader', () => {
    expect(streakToShow({ memberId: 'me', length: 2 }, 'me')).toBe(2);
    expect(streakToShow({ memberId: 'me', length: 7 }, 'me')).toBe(7);
  });

  it('says nothing about a run of one', () => {
    expect(streakToShow({ memberId: 'me', length: 1 }, 'me')).toBeNull();
  });

  it('never congratulates the reader for somebody else’s run', () => {
    expect(streakToShow({ memberId: 'luis', length: 5 }, 'me')).toBeNull();
  });

  it('says nothing when there is no streak or no membership', () => {
    expect(streakToShow(null, 'me')).toBeNull();
    expect(streakToShow(undefined, 'me')).toBeNull();
    expect(streakToShow({ memberId: 'me', length: 5 }, null)).toBeNull();
  });
});

describe('outcomeOf', () => {
  const answer = (overrides: Partial<LoggedAnswer> = {}): LoggedAnswer => ({
    log: { id: 'log-9', memberId: 'member-me', createdAt: new Date(50_000) },
    pointsEarned: 10,
    passBonus: 0,
    balance: 120,
    streak: null,
    duplicate: false,
    ...overrides,
  });

  it('starts the undo window when the answer arrived here, not when the server wrote it', () => {
    // The two clocks are not the same clock. A device nine seconds ahead of the
    // server would otherwise open the sheet with the offer already spent.
    const answeredAt = 59_000;
    const outcome = outcomeOf(answer(), 'chore.wash-dishes', answeredAt);
    expect(outcome.answeredAt).toBe(answeredAt);
    expect(undoSecondsLeft(outcome.answeredAt, answeredAt)).toBe(8);
  });

  it('gives a duplicate the same full window as a first log', () => {
    // A double tap hands back a log that may be most of a minute old (spec
    // §3.1); the person still tapped just now, and still deserves the undo.
    const old = answer({
      duplicate: true,
      log: { id: 'log-1', memberId: 'member-me', createdAt: new Date(0) },
    });
    const answeredAt = 30_000;
    expect(undoSecondsLeft(outcomeOf(old, null, answeredAt).answeredAt, answeredAt)).toBe(8);
  });

  it('reads the streak against the member who actually logged it', () => {
    // Which is not necessarily the reader's membership in the household they
    // happen to be looking at: a sticker can belong to another home.
    const mine = answer({ streak: { memberId: 'member-me', length: 3 } });
    expect(outcomeOf(mine, null, 0).streakLength).toBe(3);

    const theirs = answer({ streak: { memberId: 'member-luis', length: 4 } });
    expect(outcomeOf(theirs, null, 0).streakLength).toBeNull();
  });

  it('carries the rest of the answer through untouched', () => {
    const outcome = outcomeOf(answer({ passBonus: 10, balance: 300 }), 'Feed the sourdough', 7);
    expect(outcome).toMatchObject({
      logId: 'log-9',
      choreName: 'Feed the sourdough',
      pointsEarned: 10,
      passBonus: 10,
      balance: 300,
      duplicate: false,
    });
  });
});

describe('releaseAttempt', () => {
  it('clears the attempt the screen was showing', () => {
    const attempt = pending();
    expect(releaseAttempt(attempt, attempt.id)).toBeNull();
  });

  it('leaves somebody else’s attempt alone', () => {
    // A screen unmounting late — a native transition finishing after the next
    // tap has already started — must not wipe the log now in flight.
    const first = pending();
    const second = beginAttempt(null, target(), 10).attempt;
    expect(second.id).not.toBe(first.id);
    expect(releaseAttempt(second, first.id)).toBe(second);
  });

  it('does nothing when the screen never showed one', () => {
    const attempt = pending();
    expect(releaseAttempt(attempt, null)).toBe(attempt);
    expect(releaseAttempt(null, 'anything')).toBeNull();
  });

  it('gives every attempt its own identity, even for the same tile', () => {
    const first = beginAttempt(null, target(), 0).attempt;
    const settled = failAttempt(first, choreAttemptKey(CHORE), 'chore_archived');
    const again = beginAttempt(settled, target(), 0).attempt;
    expect(again.id).not.toBe(first.id);
  });

  it('keeps one attempt’s identity across its own transitions', () => {
    const inFlight = pending();
    const done = completeAttempt(inFlight, choreAttemptKey(CHORE), outcome());
    expect(done?.id).toBe(inFlight.id);
    expect(undoAttempt(done, choreAttemptKey(CHORE), 1)?.id).toBe(inFlight.id);
  });
});
