import { describe, expect, it } from 'vitest';
import {
  forgetScan,
  noPendingScan,
  PENDING_SCAN_TTL_MS,
  type PendingScanState,
  rememberScan,
  takeScan,
} from '../src/features/logging/pending-scan';

const NOW = 1_000_000;
const KITCHEN = 'a1B2c3D4e5F6g7H8';
const BATHROOM = 'z9Y8x7W6v5U4t3S2';

describe('rememberScan', () => {
  it('keeps a token for after the sign-in', () => {
    const state = rememberScan(noPendingScan, { token: KITCHEN, source: 'qr' }, NOW);
    expect(state.pending).toEqual({ token: KITCHEN, source: 'qr', rememberedAt: NOW });
  });

  it('lets the newest sticker win', () => {
    const first = rememberScan(noPendingScan, { token: KITCHEN, source: 'qr' }, NOW);
    const second = rememberScan(first, { token: BATHROOM, source: 'link' }, NOW);
    expect(second.pending).toEqual({ token: BATHROOM, source: 'link', rememberedAt: NOW });
  });

  it('changes nothing when the same sticker is seen again', () => {
    const first = rememberScan(noPendingScan, { token: KITCHEN, source: 'qr' }, NOW);
    // Identity, not just equality: the capture effect re-runs on every render of
    // the route, and a new object each time would wake every subscriber.
    expect(rememberScan(first, { token: KITCHEN, source: 'qr' }, NOW)).toBe(first);
  });

  it('notices when the same token arrives with a different attribution', () => {
    const first = rememberScan(noPendingScan, { token: KITCHEN, source: 'link' }, NOW);
    const second = rememberScan(first, { token: KITCHEN, source: 'widget' }, NOW);
    expect(second.pending?.source).toBe('widget');
  });
});

describe('takeScan', () => {
  it('hands the token over exactly once', () => {
    const remembered = rememberScan(noPendingScan, { token: KITCHEN, source: 'qr' }, NOW);

    const first = takeScan(remembered, NOW);
    expect(first.taken).toMatchObject({ token: KITCHEN, source: 'qr' });

    const second = takeScan(first.state, NOW);
    expect(second.taken).toBeNull();
  });

  it('empties the store in the same step, so a remount finds nothing', () => {
    const remembered = rememberScan(noPendingScan, { token: KITCHEN, source: 'qr' }, NOW);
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
    const { state } = takeScan(
      rememberScan(noPendingScan, { token: KITCHEN, source: 'qr' }, NOW),
      NOW,
    );
    const again = rememberScan(state, { token: BATHROOM, source: 'qr' }, NOW);
    expect(takeScan(again, NOW).taken?.token).toBe(BATHROOM);
  });
});

describe('forgetScan', () => {
  it('drops a token unresumed when the person behind the session changes', () => {
    const remembered = rememberScan(noPendingScan, { token: KITCHEN, source: 'qr' }, NOW);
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
    const state = rememberScan(noPendingScan, { token: KITCHEN, source: 'qr' }, T0);
    expect(takeScan(state, T0 + PENDING_SCAN_TTL_MS - 1).taken?.token).toBe(KITCHEN);
  });

  it('is dropped once the window has passed, rather than logged much later', () => {
    // Somebody scanned a jar, was asked to sign in, and went to make lunch. The
    // chore they did is not the chore they will be credited with an hour later.
    const state = rememberScan(noPendingScan, { token: KITCHEN, source: 'qr' }, T0);
    const result = takeScan(state, T0 + PENDING_SCAN_TTL_MS + 1);
    expect(result.taken).toBeNull();
    expect(result.state.pending).toBeNull();
  });

  it('keeps the moment it was first seen when the same sticker is seen again', () => {
    const first = rememberScan(noPendingScan, { token: KITCHEN, source: 'qr' }, T0);
    const again = rememberScan(first, { token: KITCHEN, source: 'qr' }, T0 + 60_000);
    // The wait started when the sticker was scanned, not when the screen
    // re-rendered, or a route that keeps re-rendering would never expire.
    expect(takeScan(again, T0 + PENDING_SCAN_TTL_MS + 1).taken).toBeNull();
  });

  it('starts a fresh window for a different sticker', () => {
    const first = rememberScan(noPendingScan, { token: KITCHEN, source: 'qr' }, T0);
    const second = rememberScan(first, { token: BATHROOM, source: 'qr' }, T0 + 60_000);
    expect(takeScan(second, T0 + 60_000 + PENDING_SCAN_TTL_MS - 1).taken?.token).toBe(BATHROOM);
  });

  it('survives a clock that moved backwards rather than expiring at once', () => {
    const state = rememberScan(noPendingScan, { token: KITCHEN, source: 'qr' }, T0);
    expect(takeScan(state, T0 - 60_000).taken?.token).toBe(KITCHEN);
  });
});
