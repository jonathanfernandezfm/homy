import { describe, expect, it, vi } from 'vitest';
import { createUnauthorizedHandler } from '../src/features/session/unauthorized';

/**
 * What happens when the server stops accepting a session mid-app. The failure
 * mode this guards against is a burst: one batched tRPC request can fail four
 * queries at once, and four sign-outs racing each other is how a session ends up
 * half cleared.
 */

function handlerWith(segment: string | undefined) {
  const signOut = vi.fn(async () => {});
  const navigate = vi.fn();
  const forget = vi.fn();
  const handle = createUnauthorizedHandler({
    signOut,
    navigate,
    forget,
    currentSegment: () => segment,
  });
  return { handle, signOut, navigate, forget };
}

describe('createUnauthorizedHandler', () => {
  it('forgets the session, then sends the person to sign in', async () => {
    const { handle, signOut, navigate } = handlerWith('(tabs)');
    await handle();
    expect(signOut).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledWith('/welcome');
  });

  it('collapses a burst of failures into one sign-out', async () => {
    const { handle, signOut, navigate, forget } = handlerWith('(tabs)');
    await Promise.all([handle(), handle(), handle()]);
    expect(signOut).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledTimes(1);
    expect(forget).toHaveBeenCalledTimes(1);
  });

  it('forgets the previous person: cached data and the active household', async () => {
    // Otherwise the next person to sign in on this device starts pointed at a
    // home they may not be in, with the last one's answers still in the cache.
    const { handle, forget } = handlerWith('(tabs)');
    await handle();
    expect(forget).toHaveBeenCalledTimes(1);
  });

  it('forgets even when the sign-out request itself fails', async () => {
    const signOut = vi.fn(async () => {
      throw new Error('unreachable');
    });
    const forget = vi.fn();
    const handle = createUnauthorizedHandler({
      signOut,
      navigate: vi.fn(),
      forget,
      currentSegment: () => '(tabs)',
    });
    await handle();
    expect(forget).toHaveBeenCalledTimes(1);
  });

  it('forgets the previous person even on a public route it will not leave', async () => {
    const { handle, forget, navigate } = handlerWith('(auth)');
    await handle();
    expect(forget).toHaveBeenCalledTimes(1);
    expect(navigate).not.toHaveBeenCalled();
  });

  it('handles a second dead session later on', async () => {
    const { handle, signOut } = handlerWith('(tabs)');
    await handle();
    await handle();
    expect(signOut).toHaveBeenCalledTimes(2);
  });

  it('still ends at sign-in when the sign-out itself fails', async () => {
    const signOut = vi.fn(async () => {
      throw new Error('unreachable');
    });
    const navigate = vi.fn();
    const handle = createUnauthorizedHandler({
      signOut,
      navigate,
      forget: vi.fn(),
      currentSegment: () => '(onboarding)',
    });
    await handle();
    expect(navigate).toHaveBeenCalledWith('/welcome');
  });

  it('leaves a half-typed password alone', async () => {
    // Already on the sign-in screen: replacing the route would throw the form
    // away to arrive where the person already is.
    const { handle, signOut, navigate } = handlerWith('(auth)');
    await handle();
    expect(signOut).toHaveBeenCalledTimes(1);
    expect(navigate).not.toHaveBeenCalled();
  });

  it('leaves the gallery alone, which runs with no API at all', async () => {
    const { handle, navigate } = handlerWith('_design');
    await handle();
    expect(navigate).not.toHaveBeenCalled();
  });
});
