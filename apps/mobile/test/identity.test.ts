import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * `AsyncStorage` is a native module, and the active-household store reaches it
 * the moment it is imported. Nothing here is about persistence, so it is stubbed
 * — this file is about *what is dropped* when the person behind the session
 * changes, which is the one decision in `identity.ts`.
 */
vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: async () => null,
    setItem: async () => undefined,
    removeItem: async () => undefined,
  },
}));

const { forgetPreviousIdentity } = await import('../src/features/session/identity');
const { useHouseholdStore } = await import('../src/state/household-store');
const { useLogAttemptStore } = await import('../src/state/log-attempt-store');
const { usePendingScanStore } = await import('../src/state/pending-scan-store');
const { useHouseholdDraftStore } = await import('../src/features/onboarding/draft-store');
const { choreAttemptKey } = await import('../src/features/logging/log-attempt');

const TOKEN = 'a1B2c3D4e5F6g7H8';

function loadEverything(): void {
  useHouseholdStore.getState().setActiveHousehold('household-1');
  useHouseholdDraftStore.getState().setDraft({ name: 'The Ruiz house', timezone: 'Europe/Madrid' });
  usePendingScanStore
    .getState()
    .remember({ target: { kind: 'token', token: TOKEN }, source: 'qr' });
  useLogAttemptStore.getState().begin({
    key: choreAttemptKey('chore-1'),
    choreId: 'chore-1',
    token: null,
    choreName: 'chore.wash-dishes',
    points: 10,
    taskId: null,
    source: 'app',
  });
}

describe('forgetPreviousIdentity', () => {
  beforeEach(() => {
    useHouseholdStore.getState().setActiveHousehold(null);
    useHouseholdDraftStore.getState().clearDraft();
    usePendingScanStore.getState().forget();
    useLogAttemptStore.getState().clear();
  });

  it('leaves nothing of the previous person behind on a departure', () => {
    loadEverything();
    let cleared = 0;
    forgetPreviousIdentity({
      clear: () => {
        cleared += 1;
      },
    } as never);

    expect(useHouseholdStore.getState().activeHouseholdId).toBeNull();
    expect(useHouseholdDraftStore.getState().draft).toBeNull();
    expect(usePendingScanStore.getState().pending).toBeNull();
    expect(useLogAttemptStore.getState().attempt).toBeNull();
    expect(cleared).toBe(1);
  });

  it('keeps the sticker on an arrival, and drops everything else', () => {
    // A sign-in or a sign-up: the person holding the sticker is the person who
    // just arrived, and dropping it here would mean the sticker works for
    // everybody except the one reader who had to make an account first.
    loadEverything();
    forgetPreviousIdentity({ clear: () => undefined } as never, { keepPendingScan: true });

    expect(usePendingScanStore.getState().pending).toMatchObject({
      target: { kind: 'token', token: TOKEN },
      source: 'qr',
    });
    expect(useHouseholdStore.getState().activeHouseholdId).toBeNull();
    expect(useHouseholdDraftStore.getState().draft).toBeNull();
    expect(useLogAttemptStore.getState().attempt).toBeNull();
  });

  it('treats an explicit `false` the same as not asking', () => {
    loadEverything();
    forgetPreviousIdentity({ clear: () => undefined } as never, { keepPendingScan: false });
    expect(usePendingScanStore.getState().pending).toBeNull();
  });

  it('is harmless when there is nothing to forget', () => {
    let cleared = 0;
    forgetPreviousIdentity({
      clear: () => {
        cleared += 1;
      },
    } as never);
    expect(cleared).toBe(1);
    expect(usePendingScanStore.getState().pending).toBeNull();
  });
});
