import { describe, expect, it } from 'vitest';
import {
  type GateInput,
  gateDecision,
  householdsStateOf,
  isPublicSegment,
  sessionStateOf,
  stepIdentity,
} from '../src/features/session/gate-state';

/**
 * The routing rules, enumerated. A wrong answer here is a blank screen or a
 * redirect loop in the real app, and neither is visible to a typecheck — which
 * is the whole reason the rules were pulled out of the component (spec §8).
 */

function decide(overrides: Partial<GateInput>) {
  return gateDecision({
    segment: '(tabs)',
    session: 'signed-in',
    households: 'some',
    wait: 'quiet',
    ...overrides,
  });
}

describe('isPublicSegment', () => {
  it('lets the auth group and the gallery render with no session', () => {
    expect(isPublicSegment('(auth)')).toBe(true);
    expect(isPublicSegment('_design')).toBe(true);
    expect(isPublicSegment('_sitemap')).toBe(true);
    expect(isPublicSegment('+not-found')).toBe(true);
  });

  it('treats the first frame, before any route resolved, as public', () => {
    expect(isPublicSegment(undefined)).toBe(true);
  });

  it('guards everything else', () => {
    expect(isPublicSegment('(tabs)')).toBe(false);
    expect(isPublicSegment('(onboarding)')).toBe(false);
    expect(isPublicSegment('q')).toBe(false);
    expect(isPublicSegment('scan')).toBe(false);
  });
});

describe('gateDecision on a public route', () => {
  it('renders the gallery whatever the API is doing', () => {
    for (const session of ['pending', 'signed-out', 'unreachable'] as const) {
      expect(decide({ segment: '_design', session, households: 'idle', wait: 'expired' })).toEqual({
        kind: 'children',
      });
    }
  });

  it('renders welcome and sign-in with the server down, so there is a way out', () => {
    expect(
      decide({ segment: '(auth)', session: 'unreachable', households: 'idle', wait: 'expired' }),
    ).toEqual({ kind: 'children' });
  });

  it('sends somebody signed in straight to the group their household implies', () => {
    expect(decide({ segment: '(auth)', households: 'some' })).toEqual({
      kind: 'redirect',
      href: '/',
    });
    expect(decide({ segment: '(auth)', households: 'none' })).toEqual({
      kind: 'redirect',
      href: '/start',
    });
  });

  it('keeps them on the sign-in screen while the household list is unknown', () => {
    // Otherwise the sign-in button would bounce through `/` and back, which is
    // the flash the redirect exists to avoid.
    expect(decide({ segment: '(auth)', households: 'pending' })).toEqual({ kind: 'children' });
    expect(decide({ segment: '(auth)', households: 'idle' })).toEqual({ kind: 'children' });
  });

  it('lets a failed list land on the tabs, where the retry screen lives', () => {
    expect(decide({ segment: '(auth)', households: 'error' })).toEqual({
      kind: 'redirect',
      href: '/',
    });
  });
});

describe('gateDecision while the session is unknown', () => {
  it('walks splash → loading → retry rather than waiting forever', () => {
    expect(decide({ session: 'pending', households: 'idle', wait: 'quiet' })).toEqual({
      kind: 'splash',
    });
    expect(decide({ session: 'pending', households: 'idle', wait: 'long' })).toEqual({
      kind: 'loading',
    });
    expect(decide({ session: 'pending', households: 'idle', wait: 'expired' })).toEqual({
      kind: 'unreachable',
    });
  });

  it('shows the retry screen at once when the session request itself failed', () => {
    expect(decide({ session: 'unreachable', households: 'idle', wait: 'quiet' })).toEqual({
      kind: 'unreachable',
    });
  });
});

describe('gateDecision for a guarded route', () => {
  it('sends somebody signed out to welcome', () => {
    expect(decide({ session: 'signed-out', households: 'idle' })).toEqual({
      kind: 'redirect',
      href: '/welcome',
    });
  });

  it('sends somebody with no household to onboarding', () => {
    expect(decide({ households: 'none' })).toEqual({ kind: 'redirect', href: '/start' });
  });

  it('renders the tabs once a household is known', () => {
    expect(decide({ households: 'some' })).toEqual({ kind: 'children' });
  });

  it('waits, then offers a retry, while the household list is pending', () => {
    expect(decide({ households: 'pending', wait: 'quiet' })).toEqual({ kind: 'splash' });
    expect(decide({ households: 'pending', wait: 'long' })).toEqual({ kind: 'loading' });
    expect(decide({ households: 'pending', wait: 'expired' })).toEqual({ kind: 'unreachable' });
  });

  it('never blames the reader for a list that failed', () => {
    expect(decide({ households: 'error' })).toEqual({ kind: 'unreachable' });
  });

  it('renders onboarding whether or not there is a household yet', () => {
    // A first home is created here; an extra one will be (T12). Redirecting away
    // the moment the list turns non-empty would cut the flow off at its last step.
    for (const households of ['none', 'some', 'pending', 'error'] as const) {
      expect(decide({ segment: '(onboarding)', households })).toEqual({ kind: 'children' });
    }
  });

  it('still guards onboarding against somebody signed out', () => {
    expect(decide({ segment: '(onboarding)', session: 'signed-out', households: 'idle' })).toEqual({
      kind: 'redirect',
      href: '/welcome',
    });
  });
});

describe('sessionStateOf', () => {
  it('trusts a session in hand over a failed refetch', () => {
    expect(sessionStateOf({ signedIn: true, isPending: false, failure: { status: 0 } })).toBe(
      'signed-in',
    );
  });

  it('is pending while better-auth reads the keychain', () => {
    expect(sessionStateOf({ signedIn: false, isPending: true, failure: null })).toBe('pending');
  });

  it('never signs somebody out over a server-side failure', () => {
    // A 502 from a proxy while the API restarts, or a 500 from a broken
    // deployment, says nothing about whether this person is signed in — and
    // answering it with the sign-in screen throws away a live session.
    expect(sessionStateOf({ signedIn: false, isPending: false, failure: { status: 500 } })).toBe(
      'unreachable',
    );
    expect(sessionStateOf({ signedIn: false, isPending: false, failure: { status: 502 } })).toBe(
      'unreachable',
    );
    expect(sessionStateOf({ signedIn: false, isPending: false, failure: { status: 503 } })).toBe(
      'unreachable',
    );
  });

  it('never signs somebody out over a rate-limited session check', () => {
    // The API limits `/get-session` per address, and behind Docker every phone
    // in the house shares the bridge gateway's address: a busy minute answers
    // 429. It says nothing about whether this person is signed in, and the
    // retry path is the honest reading of it.
    expect(sessionStateOf({ signedIn: false, isPending: false, failure: { status: 429 } })).toBe(
      'unreachable',
    );
  });

  it('reads every status that is not 401 or 403 as no answer at all', () => {
    // Only the two statuses that mean "this caller is not authenticated" may
    // end a session. A 400 from a malformed request, a 404 from a misrouted
    // proxy, a 429 from the limiter: none of them is an answer about identity.
    for (const status of [400, 404, 408, 418, 429, 451]) {
      expect(sessionStateOf({ signedIn: false, isPending: false, failure: { status } })).toBe(
        'unreachable',
      );
    }
  });

  it('separates "nobody is signed in" from "nothing answered"', () => {
    expect(sessionStateOf({ signedIn: false, isPending: false, failure: null })).toBe('signed-out');
    expect(sessionStateOf({ signedIn: false, isPending: false, failure: { status: 0 } })).toBe(
      'unreachable',
    );
    expect(
      sessionStateOf({ signedIn: false, isPending: false, failure: new TypeError('fetch failed') }),
    ).toBe('unreachable');
    // A 401 or a 403 is an answer, not a broken connection.
    expect(sessionStateOf({ signedIn: false, isPending: false, failure: { status: 401 } })).toBe(
      'signed-out',
    );
    expect(sessionStateOf({ signedIn: false, isPending: false, failure: { status: 403 } })).toBe(
      'signed-out',
    );
  });
});

describe('householdsStateOf', () => {
  it('is idle while the query is not allowed to run', () => {
    expect(householdsStateOf({ enabled: false, isError: false, count: undefined })).toBe('idle');
  });

  it('reads an empty list as "no household"', () => {
    expect(householdsStateOf({ enabled: true, isError: false, count: 0 })).toBe('none');
    expect(householdsStateOf({ enabled: true, isError: false, count: 2 })).toBe('some');
  });

  it('prefers the answer it already has over a failed refetch', () => {
    expect(householdsStateOf({ enabled: true, isError: true, count: 1 })).toBe('some');
    expect(householdsStateOf({ enabled: true, isError: true, count: undefined })).toBe('error');
  });

  it('is pending before the first answer', () => {
    expect(householdsStateOf({ enabled: true, isError: false, count: undefined })).toBe('pending');
  });
});

describe('stepIdentity', () => {
  it('forgets when a live session ends', () => {
    const step = stepIdentity('signed-in', 'signed-out');
    expect(step).toEqual({ settled: 'signed-out', forget: true });
  });

  it('does not forget again while a refetch churns through pending', () => {
    // better-auth flips `isPending` back to true on *any* refetch while it holds
    // no session — a window regaining focus, an `online` event, the gate's own
    // Retry — so "signed out" arrives over and over. Forgetting each time wipes
    // the sticker somebody is holding on the sign-in screen.
    let settled = stepIdentity(null, 'signed-out').settled;
    const forgets: boolean[] = [];
    for (const state of ['pending', 'signed-out', 'pending', 'signed-out'] as const) {
      const step = stepIdentity(settled, state);
      settled = step.settled;
      forgets.push(step.forget);
    }
    expect(forgets).toEqual([false, false, false, false]);
  });

  it('forgets on the first settled answer of a launch, when nobody is signed in', () => {
    // Deliberate: a session that expired, or was revoked on another device, is
    // noticed here and whatever the last run left behind must not outlive it.
    // The capture of a pending sticker runs *after* this (`app/_layout.tsx`), so
    // a token opened on this launch still survives.
    expect(stepIdentity(null, 'signed-out')).toEqual({ settled: 'signed-out', forget: true });
  });

  it('keeps the previous person while the session check is rate-limited', () => {
    // The whole cost of getting this wrong: a cold start during a busy minute
    // would forget the active household and land on `/welcome` with the session
    // row still valid on the server.
    const rateLimited = sessionStateOf({
      signedIn: false,
      isPending: false,
      failure: { status: 429 },
    });
    expect(stepIdentity('signed-in', rateLimited)).toEqual({
      settled: 'signed-in',
      forget: false,
    });
    expect(stepIdentity(null, rateLimited)).toEqual({ settled: null, forget: false });
  });

  it('treats an unreachable server as no answer at all', () => {
    expect(stepIdentity('signed-in', 'unreachable')).toEqual({
      settled: 'signed-in',
      forget: false,
    });
    expect(stepIdentity('signed-out', 'unreachable')).toEqual({
      settled: 'signed-out',
      forget: false,
    });
    expect(stepIdentity(null, 'unreachable')).toEqual({ settled: null, forget: false });
  });

  it('remembers a live session without forgetting anything', () => {
    expect(stepIdentity(null, 'signed-in')).toEqual({ settled: 'signed-in', forget: false });
    expect(stepIdentity('signed-out', 'signed-in')).toEqual({
      settled: 'signed-in',
      forget: false,
    });
  });

  it('forgets again once a new session has come and gone', () => {
    const afterSignIn = stepIdentity('signed-out', 'signed-in');
    expect(stepIdentity(afterSignIn.settled, 'signed-out').forget).toBe(true);
  });

  it('keeps the last settled answer across a pending spell', () => {
    expect(stepIdentity('signed-in', 'pending')).toEqual({ settled: 'signed-in', forget: false });
    expect(stepIdentity(null, 'pending')).toEqual({ settled: null, forget: false });
  });
});
