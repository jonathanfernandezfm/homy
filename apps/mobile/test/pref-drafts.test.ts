import { describe, expect, it } from 'vitest';
import { destinationAfterHousehold } from '../src/features/onboarding/after-household';
import {
  effectivePref,
  failPref,
  isPrefPending,
  NO_PREF_DRAFTS,
  type NotificationPrefs,
  type PrefDrafts,
  settlePref,
  tapPref,
} from '../src/features/settings/pref-drafts';

const server: NotificationPrefs = {
  notifyActivity: true,
  notifyReminders: true,
  notifyFairness: true,
  notifyKudos: true,
};

describe('effectivePref', () => {
  it('draws the server value while there is no draft', () => {
    expect(effectivePref(NO_PREF_DRAFTS, 'notifyKudos', server)).toBe(true);
  });

  it('draws off while nothing is known — the only honest picture of "loading"', () => {
    expect(effectivePref(NO_PREF_DRAFTS, 'notifyKudos', null)).toBe(false);
  });
});

describe('tapPref', () => {
  it('flips the switch and asks for one write', () => {
    const transition = tapPref(NO_PREF_DRAFTS, 'notifyActivity', server);
    expect(effectivePref(transition.drafts, 'notifyActivity', server)).toBe(false);
    expect(transition.request).toEqual({ key: 'notifyActivity', value: false });
  });

  it('leaves the other three alone', () => {
    const transition = tapPref(NO_PREF_DRAFTS, 'notifyActivity', server);
    expect(effectivePref(transition.drafts, 'notifyKudos', server)).toBe(true);
  });

  it('records a second tap without racing the first', () => {
    const first = tapPref(NO_PREF_DRAFTS, 'notifyActivity', server);
    const second = tapPref(first.drafts, 'notifyActivity', server);
    expect(second.request).toBeNull();
    // Back where it started, on screen, with one write still travelling.
    expect(effectivePref(second.drafts, 'notifyActivity', server)).toBe(true);
    expect(isPrefPending(second.drafts, 'notifyActivity')).toBe(true);
  });
});

describe('settlePref', () => {
  it('drops the draft when the wish never moved', () => {
    const tapped = tapPref(NO_PREF_DRAFTS, 'notifyActivity', server);
    const settled = settlePref(tapped.drafts, 'notifyActivity');
    expect(settled.request).toBeNull();
    expect(settled.drafts).toEqual(NO_PREF_DRAFTS);
  });

  it('sends exactly one follow-up carrying the last wish', () => {
    // Four taps in one burst, ending back on the value the first write did not
    // carry: two writes in total, and the second one is the truth.
    let drafts: PrefDrafts = NO_PREF_DRAFTS;
    let writes = 0;
    for (let index = 0; index < 4; index += 1) {
      const next = tapPref(drafts, 'notifyKudos', server);
      drafts = next.drafts;
      if (next.request !== null) writes += 1;
    }

    const settled = settlePref(drafts, 'notifyKudos');
    if (settled.request !== null) writes += 1;

    expect(writes).toBe(2);
    // Four flips from `true` ends on `true`, which is not what was sent.
    expect(settled.request).toEqual({ key: 'notifyKudos', value: true });

    const final = settlePref(settled.drafts, 'notifyKudos');
    expect(final.request).toBeNull();
    expect(final.drafts).toEqual(NO_PREF_DRAFTS);
  });

  it('sends no follow-up when the burst ended where the write already went', () => {
    // Five taps: the wish lands on exactly what the single write carried, so
    // there is nothing left to say.
    let drafts: PrefDrafts = NO_PREF_DRAFTS;
    let writes = 0;
    for (let index = 0; index < 5; index += 1) {
      const next = tapPref(drafts, 'notifyKudos', server);
      drafts = next.drafts;
      if (next.request !== null) writes += 1;
    }

    const settled = settlePref(drafts, 'notifyKudos');
    expect(writes).toBe(1);
    expect(settled.request).toBeNull();
    expect(settled.drafts).toEqual(NO_PREF_DRAFTS);
  });
});

describe('failPref', () => {
  it('puts the switch back to whatever the server holds', () => {
    const tapped = tapPref(NO_PREF_DRAFTS, 'notifyFairness', server);
    const rolled = failPref(tapped.drafts, 'notifyFairness');
    expect(effectivePref(rolled, 'notifyFairness', server)).toBe(true);
    expect(isPrefPending(rolled, 'notifyFairness')).toBe(false);
  });

  it('throws away whatever was queued behind the failure', () => {
    // After a refusal the client does not know what the server holds, and
    // replaying a queued wish onto an unknown state is how a switch ends up
    // showing a preference nobody saved.
    const first = tapPref(NO_PREF_DRAFTS, 'notifyFairness', server);
    const second = tapPref(first.drafts, 'notifyFairness', server);
    expect(failPref(second.drafts, 'notifyFairness')).toEqual(NO_PREF_DRAFTS);
  });
});

describe('destinationAfterHousehold', () => {
  it('sends a first-run person on to the notification primer', () => {
    expect(destinationAfterHousehold(null)).toBe('/notifications');
    expect(destinationAfterHousehold('nonsense')).toBe('/notifications');
  });

  it('sends somebody adding a second home straight to it', () => {
    expect(destinationAfterHousehold('accepted')).toBe('/');
    expect(destinationAfterHousehold('declined')).toBe('/');
  });
});
