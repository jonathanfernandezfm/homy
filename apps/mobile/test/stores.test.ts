import { beforeEach, describe, expect, it } from 'vitest';
import { choreAttemptKey, type LogTarget } from '../src/features/logging/log-attempt';
import { PENDING_SCAN_TTL_MS } from '../src/features/logging/pending-scan';
import { useLogAttemptStore } from '../src/state/log-attempt-store';
import { usePendingScanStore } from '../src/state/pending-scan-store';

/**
 * The two stores T9 added. They are thin — every rule they apply lives in
 * `log-attempt.ts` and `pending-scan.ts` — but "thin" is exactly why they are
 * worth a test: the wiring is where a `set` forgets a field or an action returns
 * the wrong thing, and neither shows up in a typecheck.
 */

const CHORE = 'chore-dishes';
const TOKEN = 'a1B2c3D4e5F6g7H8';

function target(overrides: Partial<LogTarget> = {}): LogTarget {
  return {
    key: choreAttemptKey(CHORE),
    choreId: CHORE,
    token: null,
    choreName: 'chore.wash-dishes',
    points: 10,
    taskId: 'task-1',
    source: 'app',
    ...overrides,
  };
}

const outcome = {
  logId: 'log-1',
  choreName: 'chore.wash-dishes',
  pointsEarned: 10,
  passBonus: 0,
  balance: 110,
  streakLength: null,
  duplicate: false,
  answeredAt: 1_000,
};

describe('useLogAttemptStore', () => {
  beforeEach(() => {
    useLogAttemptStore.getState().clear();
  });

  it('takes the slot on the first tap and refuses the second', () => {
    expect(useLogAttemptStore.getState().begin(target())).toBe(true);
    expect(useLogAttemptStore.getState().begin(target())).toBe(false);
    expect(useLogAttemptStore.getState().attempt?.status).toBe('pending');
  });

  it('records the answer against the attempt that asked', () => {
    useLogAttemptStore.getState().begin(target());
    useLogAttemptStore.getState().complete(choreAttemptKey(CHORE), outcome);
    expect(useLogAttemptStore.getState().attempt).toMatchObject({
      status: 'done',
      outcome: { balance: 110 },
    });
  });

  it('ignores an answer for an attempt nobody is waiting on', () => {
    useLogAttemptStore.getState().begin(target());
    const before = useLogAttemptStore.getState().attempt;
    useLogAttemptStore.getState().complete('token:somebody-else', outcome);
    expect(useLogAttemptStore.getState().attempt).toBe(before);
  });

  it('carries an undo from start to refusal and back to ready', () => {
    useLogAttemptStore.getState().begin(target());
    useLogAttemptStore.getState().complete(choreAttemptKey(CHORE), outcome);

    useLogAttemptStore.getState().startUndo();
    expect(useLogAttemptStore.getState()).toMatchObject({ undoing: true, undoRefusal: null });

    useLogAttemptStore.getState().refuseUndo('undo_would_overdraw');
    expect(useLogAttemptStore.getState()).toMatchObject({
      undoing: false,
      undoRefusal: 'undo_would_overdraw',
    });

    useLogAttemptStore.getState().undone(choreAttemptKey(CHORE), 100);
    expect(useLogAttemptStore.getState()).toMatchObject({
      undoing: false,
      undoRefusal: null,
      attempt: { status: 'undone', balance: 100 },
    });
  });

  it('starts a new attempt with the undo state of the last one cleared', () => {
    useLogAttemptStore.getState().begin(target());
    useLogAttemptStore.getState().complete(choreAttemptKey(CHORE), outcome);
    useLogAttemptStore.getState().refuseUndo('already_undone');

    useLogAttemptStore.getState().begin(target({ key: 'chore:other', choreId: 'other' }));
    expect(useLogAttemptStore.getState().undoRefusal).toBeNull();
  });

  it('releases only the attempt a screen was actually showing', () => {
    useLogAttemptStore.getState().begin(target());
    const first = useLogAttemptStore.getState().attempt?.id ?? null;

    useLogAttemptStore.getState().complete(choreAttemptKey(CHORE), outcome);
    useLogAttemptStore.getState().begin(target({ key: 'chore:other', choreId: 'other' }));
    const second = useLogAttemptStore.getState().attempt;

    // The first screen unmounts late, after the next tap has taken the slot.
    useLogAttemptStore.getState().release(first);
    expect(useLogAttemptStore.getState().attempt).toBe(second);

    useLogAttemptStore.getState().release(second?.id ?? null);
    expect(useLogAttemptStore.getState().attempt).toBeNull();
  });

  it('releases nothing for a screen that never showed one', () => {
    useLogAttemptStore.getState().begin(target());
    const current = useLogAttemptStore.getState().attempt;
    useLogAttemptStore.getState().release(null);
    expect(useLogAttemptStore.getState().attempt).toBe(current);
  });
});

describe('usePendingScanStore', () => {
  beforeEach(() => {
    usePendingScanStore.getState().forget();
  });

  it('hands a remembered sticker over exactly once', () => {
    usePendingScanStore
      .getState()
      .remember({ target: { kind: 'token', token: TOKEN }, source: 'qr' });
    expect(usePendingScanStore.getState().take()).toMatchObject({
      target: { kind: 'token', token: TOKEN },
      source: 'qr',
    });
    expect(usePendingScanStore.getState().take()).toBeNull();
    expect(usePendingScanStore.getState().pending).toBeNull();
  });

  it('drops one that has been waiting too long, and empties itself doing it', () => {
    usePendingScanStore
      .getState()
      .remember({ target: { kind: 'token', token: TOKEN }, source: 'qr' });
    // Reach into the stored moment rather than the clock: the store reads
    // `Date.now()` itself, and faking time here would fake it for vitest too.
    const pending = usePendingScanStore.getState().pending;
    usePendingScanStore.setState({
      pending:
        pending === null
          ? null
          : { ...pending, rememberedAt: pending.rememberedAt - PENDING_SCAN_TTL_MS - 1 },
    });

    expect(usePendingScanStore.getState().take()).toBeNull();
    expect(usePendingScanStore.getState().pending).toBeNull();
  });

  it('forgets a token unresumed', () => {
    usePendingScanStore
      .getState()
      .remember({ target: { kind: 'token', token: TOKEN }, source: 'qr' });
    usePendingScanStore.getState().forget();
    expect(usePendingScanStore.getState().pending).toBeNull();
    expect(usePendingScanStore.getState().take()).toBeNull();
  });

  it('lets the newest sticker win', () => {
    usePendingScanStore
      .getState()
      .remember({ target: { kind: 'token', token: TOKEN }, source: 'qr' });
    usePendingScanStore
      .getState()
      .remember({ target: { kind: 'token', token: 'z9Y8x7W6v5U4t3S2' }, source: 'link' });
    expect(usePendingScanStore.getState().take()).toMatchObject({
      target: { kind: 'token', token: 'z9Y8x7W6v5U4t3S2' },
      source: 'link',
    });

    // And a widget tile waits in the same slot.
    usePendingScanStore
      .getState()
      .remember({ target: { kind: 'chore', choreId: 'chore-1' }, source: 'widget' });
    expect(usePendingScanStore.getState().take()).toMatchObject({
      target: { kind: 'chore', choreId: 'chore-1' },
      source: 'widget',
    });
  });
});
