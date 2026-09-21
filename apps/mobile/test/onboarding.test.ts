import { CHORE_CATALOG } from '@hofy/domain';
import { describe, expect, it } from 'vitest';
import {
  parseNotificationIntent,
  shouldAskAboutNotifications,
} from '../src/features/onboarding/notification-intent';
import {
  defaultSelection,
  groupCatalogByArea,
  selectionEffort,
  toggleSelection,
} from '../src/features/onboarding/starter-chores';
import { createSubmitLatch } from '../src/features/onboarding/submit-latch';
import {
  FALLBACK_TIME_ZONE,
  formatTimeZone,
  pickTimeZone,
} from '../src/features/onboarding/timezone';
import {
  INVITE_CODE_INPUT_MAX,
  inviteCodeProblem,
  normalizedInviteCode,
} from '../src/features/onboarding/validation';

describe('groupCatalogByArea', () => {
  it('covers the whole catalog exactly once', () => {
    const grouped = groupCatalogByArea().flatMap((group) => group.chores.map((chore) => chore.key));
    expect(grouped).toHaveLength(CHORE_CATALOG.length);
    expect(new Set(grouped).size).toBe(CHORE_CATALOG.length);
  });

  it('keeps the domain order of areas and the catalog order inside them', () => {
    const groups = groupCatalogByArea();
    expect(groups.map((group) => group.area)).toEqual([
      'kitchen',
      'laundry',
      'cleaning',
      'bathroom',
      'outdoor',
      'pets',
      'errands',
    ]);
    expect(groups[0]?.chores[0]?.key).toBe('wash-dishes');
  });

  it('drops an area nothing belongs to', () => {
    const kitchenOnly = CHORE_CATALOG.filter((chore) => chore.area === 'kitchen');
    expect(groupCatalogByArea(kitchenOnly).map((group) => group.area)).toEqual(['kitchen']);
  });
});

describe('defaultSelection', () => {
  it('ticks the chores the catalog marks common', () => {
    const selected = defaultSelection();
    expect(selected).toContain('wash-dishes');
    expect(selected).toContain('take-out-trash');
    expect(selected).not.toContain('mow-lawn');
    expect(selected.length).toBeGreaterThan(0);
    expect(selected.length).toBeLessThan(CHORE_CATALOG.length);
  });
});

describe('toggleSelection', () => {
  it('adds and removes one key', () => {
    expect(toggleSelection([], 'mow-lawn')).toEqual(['mow-lawn']);
    expect(toggleSelection(['mow-lawn'], 'mow-lawn')).toEqual([]);
  });

  it('keeps catalog order whatever order things were tapped in', () => {
    // The order reaches the API as `sortOrder`, so a shuffled selection would
    // shuffle the quick-log grid for everybody in the house.
    const tapped = toggleSelection(toggleSelection([], 'collect-mail'), 'wash-dishes');
    expect(tapped).toEqual(['wash-dishes', 'collect-mail']);
  });

  it('ignores a key that is not in the catalog', () => {
    expect(toggleSelection(['wash-dishes'], 'polish-the-cat')).toEqual(['wash-dishes']);
  });

  it('never produces a duplicate', () => {
    const twice = toggleSelection(['wash-dishes', 'wash-dishes'], 'cook-dinner');
    expect(twice).toEqual(['wash-dishes', 'cook-dinner']);
  });
});

describe('selectionEffort', () => {
  it('adds up the points of what is ticked', () => {
    const dishes = CHORE_CATALOG.find((chore) => chore.key === 'wash-dishes');
    const lawn = CHORE_CATALOG.find((chore) => chore.key === 'mow-lawn');
    expect(selectionEffort(['wash-dishes', 'mow-lawn'])).toBe(
      (dishes?.points ?? 0) + (lawn?.points ?? 0),
    );
    expect(selectionEffort([])).toBe(0);
  });
});

describe('pickTimeZone', () => {
  it('takes the first name the domain recognises', () => {
    expect(pickTimeZone(['Europe/Madrid'])).toBe('Europe/Madrid');
    expect(pickTimeZone([null, undefined, 'America/New_York'])).toBe('America/New_York');
  });

  it('skips the things a device reports that are not zones', () => {
    // `Intl` accepts some of these as loose aliases; a household on a fixed
    // offset would never observe daylight saving (spec §3.1).
    expect(pickTimeZone(['GMT+2', '+05:00', 'EST', ''])).toBe(FALLBACK_TIME_ZONE);
    expect(pickTimeZone([])).toBe(FALLBACK_TIME_ZONE);
    expect(pickTimeZone(['Mars/Olympus'])).toBe(FALLBACK_TIME_ZONE);
  });

  it('keeps UTC, which is a zone', () => {
    expect(pickTimeZone(['UTC'])).toBe('UTC');
  });
});

describe('formatTimeZone', () => {
  it('reads a zone name as words', () => {
    expect(formatTimeZone('Europe/Madrid')).toBe('Europe · Madrid');
    expect(formatTimeZone('America/New_York')).toBe('America · New York');
    expect(formatTimeZone('America/Argentina/Buenos_Aires')).toBe(
      'America · Argentina · Buenos Aires',
    );
    expect(formatTimeZone('UTC')).toBe('UTC');
  });
});

describe('inviteCodeProblem', () => {
  it('accepts a code however it was typed', () => {
    expect(inviteCodeProblem('ABCD2345')).toBeNull();
    expect(inviteCodeProblem('abcd-2345')).toBeNull();
    expect(inviteCodeProblem(' ABCD 2345 ')).toBeNull();
    expect(normalizedInviteCode('abcd-2345')).toBe('ABCD2345');
  });

  it('refuses a shape that cannot be a code, before a guess is spent', () => {
    // Every wrong guess counts against three rate-limit budgets (spec §9).
    expect(inviteCodeProblem('')).toBe('malformed');
    expect(inviteCodeProblem('ABC')).toBe('malformed');
    expect(inviteCodeProblem('ABCD23456')).toBe('malformed');
    // `O`, `I`, `0` and `1` are not in the alphabet: they are misreadings.
    expect(inviteCodeProblem('ABCD230I')).toBe('malformed');
    expect(normalizedInviteCode('ABC')).toBeNull();
  });
});

describe('parseNotificationIntent', () => {
  it('reads the two answers the primer can produce', () => {
    expect(parseNotificationIntent('accepted')).toBe('accepted');
    expect(parseNotificationIntent('declined')).toBe('declined');
  });

  it('treats anything else as unanswered, so the primer asks again', () => {
    expect(parseNotificationIntent(null)).toBeNull();
    expect(parseNotificationIntent(undefined)).toBeNull();
    expect(parseNotificationIntent('true')).toBeNull();
    expect(shouldAskAboutNotifications(null)).toBe(true);
    expect(shouldAskAboutNotifications('accepted')).toBe(false);
    expect(shouldAskAboutNotifications('declined')).toBe(false);
  });
});

describe('createSubmitLatch', () => {
  it('lets the first tap through and swallows the ones on top of it', () => {
    // The window this closes: `mutation.isPending` goes false the moment the
    // server answers, while the screen is still awaiting the household refetch
    // before it navigates — and a second tap in there creates a second home.
    const latch = createSubmitLatch();
    expect(latch.begin()).toBe(true);
    expect(latch.begin()).toBe(false);
    expect(latch.begin()).toBe(false);
    expect(latch.isBusy()).toBe(true);
  });

  it('reopens once the attempt is released, so a failure can be retried', () => {
    const latch = createSubmitLatch();
    latch.begin();
    latch.release();
    expect(latch.isBusy()).toBe(false);
    expect(latch.begin()).toBe(true);
  });

  it('stays shut for as long as it is held, however long the work takes', async () => {
    const latch = createSubmitLatch();
    expect(latch.begin()).toBe(true);
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(latch.begin()).toBe(false);
  });
});

describe('INVITE_CODE_INPUT_MAX', () => {
  it('has room for a code pasted with spaces and a typographic dash', () => {
    // `maxLength` truncates *before* the value reaches the field, so a limit
    // tighter than the decorated form silently eats the last characters.
    const pasted = 'ABCD – EFGH';
    expect(pasted.length).toBeLessThanOrEqual(INVITE_CODE_INPUT_MAX);
    expect(normalizedInviteCode(pasted)).toBe('ABCDEFGH');
    expect(inviteCodeProblem(pasted)).toBeNull();
  });
});
