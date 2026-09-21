import { MEMBER_COLORS } from '@hofy/domain';
import type { TFunction } from 'i18next';
import { describe, expect, it } from 'vitest';
import { memberAvatarColorFor, memberAvatarColors } from '../src/design/tokens';
import {
  householdAfterLeaving,
  isDifferentHousehold,
} from '../src/features/household/active-household';
import {
  hasSettingsProblem,
  settingsPatch,
  settingsProblems,
} from '../src/features/household/household-settings';
import {
  displayInviteCode,
  inviteClipboardText,
  inviteShareMessage,
} from '../src/features/household/invite-share';
import {
  avatarColorFor,
  buildMemberRows,
  heirAfterLeaving,
  type MemberProfileShape,
} from '../src/features/household/member-list';

/** A fake `t` that renders `key(a=1, b=2)`, so interpolation is visible. */
const fakeT = ((key: string, values?: Record<string, unknown>) => {
  if (values === undefined) return key;
  const parts = Object.entries(values)
    .map(([name, value]) => `${name}=${String(value)}`)
    .join(', ');
  return `${key}(${parts})`;
}) as unknown as TFunction;

const member = (partial: Partial<MemberProfileShape> & { id: string }): MemberProfileShape => ({
  name: partial.id,
  avatarColor: MEMBER_COLORS[0],
  role: 'member',
  points: 0,
  ...partial,
});

describe('avatarColorFor', () => {
  it('maps each painted member colour onto its accessible sibling', () => {
    // The API stores chart hues; an avatar carries 12 px initials on them, and
    // none of the painted six clears 4.5:1 (spec §6).
    MEMBER_COLORS.forEach((stored, index) => {
      expect(avatarColorFor(stored, 'seed')).toBe(memberAvatarColors[index]);
    });
  });

  it('falls back to the hashed hue for a colour nobody issued', () => {
    expect(avatarColorFor('#123456', 'm1')).toBe(memberAvatarColorFor('m1'));
    expect(avatarColorFor('', 'm1')).toBe(memberAvatarColorFor('m1'));
  });
});

describe('buildMemberRows', () => {
  const members = [
    member({ id: 'm1', name: 'Ana', role: 'owner', points: 120 }),
    member({ id: 'm2', name: 'Luis', points: 80 }),
    member({ id: 'm3', name: 'Mia', points: 300 }),
  ];

  it('keeps the API order — tenure, not points', () => {
    // A housemate list that reorders when somebody logs a chore is a
    // leaderboard, which spec §1 asks this product not to be.
    const rows = buildMemberRows({ members, viewerMemberId: 'm2' });
    expect(rows.map((row) => row.memberId)).toEqual(['m1', 'm2', 'm3']);
  });

  it('marks the reader and the owner', () => {
    const rows = buildMemberRows({ members, viewerMemberId: 'm2' });
    expect(rows.map((row) => row.isYou)).toEqual([false, true, false]);
    expect(rows.map((row) => row.isOwner)).toEqual([true, false, false]);
  });

  it('lets an owner remove everybody but themselves', () => {
    const rows = buildMemberRows({ members, viewerMemberId: 'm1' });
    expect(rows.map((row) => row.removable)).toEqual([false, true, true]);
  });

  it('lets a plain member remove nobody', () => {
    const rows = buildMemberRows({ members, viewerMemberId: 'm2' });
    expect(rows.every((row) => !row.removable)).toBe(true);
  });

  it('offers no removal while the reader is still unknown', () => {
    const rows = buildMemberRows({ members, viewerMemberId: null });
    expect(rows.every((row) => !row.removable)).toBe(true);
  });
});

describe('heirAfterLeaving', () => {
  const rowsFor = (viewer: string) =>
    buildMemberRows({
      members: [
        member({ id: 'm1', name: 'Ana', role: 'owner' }),
        member({ id: 'm2', name: 'Luis' }),
      ],
      viewerMemberId: viewer,
    });

  it('names the longest-standing other member when the owner is the one leaving', () => {
    expect(heirAfterLeaving(rowsFor('m1'))?.name).toBe('Luis');
  });

  it('names nobody when the leaver does not own the household', () => {
    expect(heirAfterLeaving(rowsFor('m2'))).toBeNull();
  });

  it('names nobody when the owner is the last one here', () => {
    const rows = buildMemberRows({
      members: [member({ id: 'm1', name: 'Ana', role: 'owner' })],
      viewerMemberId: 'm1',
    });
    expect(heirAfterLeaving(rows)).toBeNull();
  });
});

describe('householdAfterLeaving', () => {
  const homes = [{ id: 'h1' }, { id: 'h2' }, { id: 'h3' }];

  it('moves off the household that was just left', () => {
    expect(householdAfterLeaving(homes, 'h1', 'h1')).toBe('h2');
  });

  it('stays where it was when another household was left', () => {
    expect(householdAfterLeaving(homes, 'h3', 'h1')).toBe('h1');
  });

  it('takes the oldest membership when the pointer is nowhere', () => {
    expect(householdAfterLeaving(homes, 'h2', null)).toBe('h1');
  });

  it('empties the pointer when the last household is gone', () => {
    expect(householdAfterLeaving([{ id: 'h1' }], 'h1', 'h1')).toBeNull();
    expect(householdAfterLeaving([], 'h1', 'h1')).toBeNull();
  });

  it('does not keep a pointer that is no longer in the list at all', () => {
    // Removed from `h9` on another device: the stale id must not survive.
    expect(householdAfterLeaving(homes, 'h2', 'h9')).toBe('h1');
  });
});

describe('isDifferentHousehold', () => {
  it('is false for the household already being looked at', () => {
    expect(isDifferentHousehold('h1', 'h1')).toBe(false);
    expect(isDifferentHousehold('h1', 'h2')).toBe(true);
    expect(isDifferentHousehold('h1', null)).toBe(true);
  });
});

describe('invite sharing', () => {
  it('shows the code in halves, because eight characters cannot be read aloud', () => {
    expect(displayInviteCode('ABCDEFGH')).toBe('ABCD-EFGH');
    expect(displayInviteCode('abcd efgh')).toBe('ABCD-EFGH');
  });

  it('hands anything that is not a code straight back, rather than blowing up', () => {
    expect(displayInviteCode('nope')).toBe('nope');
    expect(displayInviteCode('')).toBe('');
  });

  it('copies the bare code and shares a sentence around it', () => {
    expect(inviteClipboardText('ABCDEFGH')).toBe('ABCD-EFGH');
    expect(inviteShareMessage(fakeT, { householdName: 'Casa Demo', code: 'ABCDEFGH' })).toBe(
      'household.shareMessage(household=Casa Demo, code=ABCD-EFGH)',
    );
  });
});

describe('household settings', () => {
  const current = { name: 'Casa Demo', timezone: 'Europe/Madrid', reminderTime: '09:00' };

  it('accepts what the API accepts', () => {
    expect(hasSettingsProblem(settingsProblems(current))).toBe(false);
  });

  it('refuses a blank name, an unknown zone and a malformed time', () => {
    expect(settingsProblems({ ...current, name: '   ' }).name).toBe('nameRequired');
    expect(settingsProblems({ ...current, timezone: 'GMT+2' }).timezone).toBe('timezoneInvalid');
    expect(settingsProblems({ ...current, timezone: '+05:00' }).timezone).toBe('timezoneInvalid');
    expect(settingsProblems({ ...current, reminderTime: '9:00' }).reminderTime).toBe(
      'reminderInvalid',
    );
    expect(settingsProblems({ ...current, reminderTime: '24:00' }).reminderTime).toBe(
      'reminderInvalid',
    );
  });

  it('sends only what moved', () => {
    expect(settingsPatch({ ...current, name: 'Casa Nueva' }, current)).toEqual({
      name: 'Casa Nueva',
    });
    expect(settingsPatch({ ...current, reminderTime: '18:30' }, current)).toEqual({
      defaultReminderTime: '18:30',
    });
  });

  it('sends nothing at all when nothing moved, whitespace included', () => {
    expect(settingsPatch(current, current)).toBeNull();
    expect(settingsPatch({ ...current, name: '  Casa Demo  ' }, current)).toBeNull();
  });

  it('sends all three when all three moved', () => {
    expect(
      settingsPatch({ name: 'Otra', timezone: 'America/Bogota', reminderTime: '07:15' }, current),
    ).toEqual({ name: 'Otra', timezone: 'America/Bogota', defaultReminderTime: '07:15' });
  });
});
