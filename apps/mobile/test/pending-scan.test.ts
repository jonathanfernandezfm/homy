import { describe, expect, it } from 'vitest';
import type { LogAttemptSource } from '../src/features/logging/log-attempt';
import {
  forgetScan,
  noPendingScan,
  PENDING_SCAN_TTL_MS,
  type PendingScanState,
  rememberScan,
  type ScannedSticker,
  takeScan,
} from '../src/features/logging/pending-scan';

const NOW = 1_000_000;
const KITCHEN = 'a1B2c3D4e5F6g7H8';
const BATHROOM = 'z9Y8x7W6v5U4t3S2';
const PORCH_CHORE = '0199f4c2-8a1e-7c31-9a2b-2f1d3e4a5b6c';

function sticker(token: string, source: LogAttemptSource = 'qr'): ScannedSticker {
  return { target: { kind: 'token', token }, source };
}

function tile(choreId: string): ScannedSticker {
  return { target: { kind: 'chore', choreId }, source: 'widget' };
}

describe('rememberScan', () => {
  it('keeps a token for after the sign-in', () => {
    const state = rememberScan(noPendingScan, sticker(KITCHEN), NOW);
    expect(state.pending).toEqual({ ...sticker(KITCHEN), rememberedAt: NOW });
  });

  it('keeps a widget tile the same way', () => {
    const state = rememberScan(noPendingScan, tile(PORCH_CHORE), NOW);
    expect(state.pending).toEqual({ ...tile(PORCH_CHORE), rememberedAt: NOW });
  });

  it('lets the newest sticker win', () => {
    const first = rememberScan(noPendingScan, sticker(KITCHEN), NOW);
    const second = rememberScan(first, sticker(BATHROOM, 'link'), NOW);
    expect(second.pending).toEqual({ ...sticker(BATHROOM, 'link'), rememberedAt: NOW });
  });

  it('does not confuse a chore id with a token that reads the same', () => {
    // The two live in one slot, so their identities have to be distinguishable
    // or a widget tile would silently satisfy a waiting sticker.
    const first = rememberScan(noPendingScan, sticker(KITCHEN), NOW);
    const second = rememberScan(first, tile(KITCHEN), NOW);
    expect(second).not.toBe(first);
    expect(second.pending?.target).toEqual({ kind: 'chore', choreId: KITCHEN });
  });

  it('changes nothing when the same sticker is seen again', () => {
    const first = rememberScan(noPendingScan, sticker(KITCHEN), NOW);
    // Identity, not just equality: the capture effect re-runs on every render of
    // the route, and a new object each time would wake every subscriber.
    expect(rememberScan(first, sticker(KITCHEN), NOW)).toBe(first);
  });

  it('notices when the same token arrives with a different attribution', () => {
    const first = rememberScan(noPendingScan, sticker(KITCHEN, 'link'), NOW);
    const second = rememberScan(first, sticker(KITCHEN, 'widget'), NOW);
    expect(second.pending?.source).toBe('widget');
  });
});

describe('takeScan', () => {
  it('hands the token over exactly once', () => {
    const remembered = rememberScan(noPendingScan, sticker(KITCHEN), NOW);

    const first = takeScan(remembered, NOW);
    expect(first.taken).toMatchObject({ target: { kind: 'token', token: KITCHEN }, source: 'qr' });

    const second = takeScan(first.state, NOW);
    expect(second.taken).toBeNull();
  });

  it('hands a widget tile over exactly once too', () => {
    const remembered = rememberScan(noPendingScan, tile(PORCH_CHORE), NOW);
    expect(takeScan(remembered, NOW).taken?.target).toEqual({
      kind: 'chore',
      choreId: PORCH_CHORE,
    });
    expect(takeScan(takeScan(remembered, NOW).state, NOW).taken).toBeNull();
  });

  it('empties the store in the same step, so a remount finds nothing', () => {
    const remembered = rememberScan(noPendingScan, sticker(KITCHEN), NOW);
    const { state } = takeScan(remembered, NOW);
    expect(state.pending).toBeNull();
    expect(takeScan(state, NOW).taken).toBeNull();
    expect(takeScan(state, NOW).taken).toBeNull();
  });

  it('is harmless when there is nothing waiting', () => {
    const empty: PendingScanState = noPendingScan;
    const result = takeScan(empty, NOW);
    expect(result.taken).toBeNull();
    expect(result.state).toBe(empty);
  });

  it('can remember a new sticker after one has been resumed', () => {
    const { state } = takeScan(rememberScan(noPendingScan, sticker(KITCHEN), NOW), NOW);
    const again = rememberScan(state, sticker(BATHROOM), NOW);
    expect(takeScan(again, NOW).taken?.target).toEqual({ kind: 'token', token: BATHROOM });
  });
});

describe('forgetScan', () => {
  it('drops a token unresumed when the person behind the session changes', () => {
    const remembered = rememberScan(noPendingScan, sticker(KITCHEN), NOW);
    const forgotten = forgetScan(remembered);
    expect(forgotten.pending).toBeNull();
    expect(takeScan(forgotten, NOW).taken).toBeNull();
  });

  it('changes nothing when there was nothing to forget', () => {
    expect(forgetScan(noPendingScan)).toBe(noPendingScan);
  });
});

describe('a token that has been waiting too long', () => {
  const T0 = 1_000_000;

  it('is handed over inside the window', () => {
    const state = rememberScan(noPendingScan, sticker(KITCHEN), T0);
    expect(takeScan(state, T0 + PENDING_SCAN_TTL_MS - 1).taken?.target).toEqual({
      kind: 'token',
      token: KITCHEN,
    });
  });

  it('is dropped once the window has passed, rather than logged much later', () => {
    // Somebody scanned a jar, was asked to sign in, and went to make lunch. The
    // chore they did is not the chore they will be credited with an hour later.
    const state = rememberScan(noPendingScan, sticker(KITCHEN), T0);
    const result = takeScan(state, T0 + PENDING_SCAN_TTL_MS + 1);
    expect(result.taken).toBeNull();
    expect(result.state.pending).toBeNull();
  });

  it('keeps the moment it was first seen when the same sticker is seen again', () => {
    const first = rememberScan(noPendingScan, sticker(KITCHEN), T0);
    const again = rememberScan(first, sticker(KITCHEN), T0 + 60_000);
    // The wait started when the sticker was scanned, not when the screen
    // re-rendered, or a route that keeps re-rendering would never expire.
    expect(takeScan(again, T0 + PENDING_SCAN_TTL_MS + 1).taken).toBeNull();
  });

  it('starts a fresh window for a different sticker', () => {
    const first = rememberScan(noPendingScan, sticker(KITCHEN), T0);
    const second = rememberScan(first, sticker(BATHROOM), T0 + 60_000);
    expect(takeScan(second, T0 + 60_000 + PENDING_SCAN_TTL_MS - 1).taken?.target).toEqual({
      kind: 'token',
      token: BATHROOM,
    });
  });

  it('survives a clock that moved backwards rather than expiring at once', () => {
    const state = rememberScan(noPendingScan, sticker(KITCHEN), T0);
    expect(takeScan(state, T0 - 60_000).taken?.target).toEqual({
      kind: 'token',
      token: KITCHEN,
    });
  });
});
