import { describe, expect, it } from 'vitest';
import {
  canRegisterToken,
  type PushState,
  type PushSupport,
  pushAction,
  pushState,
  pushStateFor,
  shouldAskOnLaunch,
} from '../src/features/notifications/push-permission';

const support = (partial: Partial<PushSupport>): PushSupport => ({
  capable: true,
  permission: null,
  ...partial,
});

/** Every state that is not the one being asserted about. */
const noise: readonly PushState[] = ['unsupported', 'checking', 'askable', 'blocked'];

describe('pushState', () => {
  it('is unsupported wherever there is no notifications module', () => {
    // A browser without Web Push: no permission question is even meaningful
    // (`lib/push.web.ts`).
    expect(pushState(support({ capable: false }))).toBe('unsupported');
    expect(
      pushState(support({ capable: false, permission: { granted: true, canAskAgain: true } })),
    ).toBe('unsupported');
  });

  it('is checking until the system has answered', () => {
    expect(pushState(support({ permission: null }))).toBe('checking');
  });

  it('separates "not yet asked" from "asked and refused"', () => {
    expect(pushState(support({ permission: { granted: false, canAskAgain: true } }))).toBe(
      'askable',
    );
    expect(pushState(support({ permission: { granted: false, canAskAgain: false } }))).toBe(
      'blocked',
    );
  });

  it('is granted when the system allows it', () => {
    expect(pushState(support({ permission: { granted: true, canAskAgain: false } }))).toBe(
      'granted',
    );
  });
});

describe('pushStateFor', () => {
  const granted = { granted: true, canAskAgain: false };

  it('is checking while a browser is still finding out what it can do', () => {
    expect(pushStateFor(null, granted)).toBe('checking');
  });

  it('reads the permission once nudges are available', () => {
    expect(pushStateFor('available', granted)).toBe('granted');
    expect(pushStateFor('available', null)).toBe('checking');
  });

  it.each(['unsupported', 'needs_home_screen', 'server_disabled'] as const)(
    'is unsupported when %s, whatever the permission says',
    (availability) => {
      expect(pushStateFor(availability, granted)).toBe('unsupported');
    },
  );
});

// The third argument arrived with Web Push (W7): a browser may only show its
// prompt from a tap, so the launch path must never ask there. The phone cases
// below pass `false` and assert exactly what they did before.
describe('shouldAskOnLaunch', () => {
  it('spends the system prompt only on somebody who already said yes', () => {
    expect(shouldAskOnLaunch('askable', 'accepted', false)).toBe(true);
  });

  it('never asks after a "not now" in the primer, or before one', () => {
    expect(shouldAskOnLaunch('askable', 'declined', false)).toBe(false);
    expect(shouldAskOnLaunch('askable', null, false)).toBe(false);
  });

  const unaskable: readonly PushState[] = ['unsupported', 'checking', 'blocked', 'granted'];
  it.each(unaskable)('never asks from %s, even after an accepted primer', (state) => {
    expect(shouldAskOnLaunch(state, 'accepted', false)).toBe(false);
  });

  it('never asks on launch where the prompt needs a tap (a browser)', () => {
    expect(shouldAskOnLaunch('askable', 'accepted', true)).toBe(false);
  });
});

describe('canRegisterToken', () => {
  it('registers only once the permission is actually granted', () => {
    expect(canRegisterToken('granted')).toBe(true);
    for (const state of noise) expect(canRegisterToken(state)).toBe(false);
  });
});

describe('pushAction', () => {
  it('offers the system prompt, the OS settings, or nothing', () => {
    expect(pushAction('askable', true)).toBe('ask');
    expect(pushAction('blocked', true)).toBe('settings');
    expect(pushAction('granted', true)).toBe('none');
    expect(pushAction('checking', true)).toBe('none');
    // A device that cannot be nudged is told why in words; sending it to
    // "phone settings" would be the wrong sentence entirely.
    expect(pushAction('unsupported', true)).toBe('none');
  });

  it('offers no settings button where the page cannot open them (a browser)', () => {
    expect(pushAction('blocked', false)).toBe('none');
    expect(pushAction('askable', false)).toBe('ask');
  });
});
