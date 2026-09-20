import { describe, expect, it } from 'vitest';
import {
  canRegisterToken,
  type PushState,
  type PushSupport,
  pushAction,
  pushState,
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
    // The browser preview: no token exists, so no permission question is even
    // meaningful (`lib/push.web.ts`).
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

describe('shouldAskOnLaunch', () => {
  it('spends the system prompt only on somebody who already said yes', () => {
    expect(shouldAskOnLaunch('askable', 'accepted')).toBe(true);
  });

  it('never asks after a "not now" in the primer, or before one', () => {
    expect(shouldAskOnLaunch('askable', 'declined')).toBe(false);
    expect(shouldAskOnLaunch('askable', null)).toBe(false);
  });

  const unaskable: readonly PushState[] = ['unsupported', 'checking', 'blocked', 'granted'];
  it.each(unaskable)('never asks from %s, even after an accepted primer', (state) => {
    expect(shouldAskOnLaunch(state, 'accepted')).toBe(false);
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
    expect(pushAction('askable')).toBe('ask');
    expect(pushAction('blocked')).toBe('settings');
    expect(pushAction('granted')).toBe('none');
    expect(pushAction('checking')).toBe('none');
    // A browser is told plainly that nudges live in the phone app; sending it
    // to "phone settings" would be the wrong sentence entirely.
    expect(pushAction('unsupported')).toBe('none');
  });
});
