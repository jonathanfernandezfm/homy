import { memberAvatarColorFor, memberAvatarColors, memberColors } from '../../design/tokens';

/**
 * The people in a household, as the Home base screen draws them.
 *
 * Two things are decided here rather than in the view, because both are rules
 * and neither is layout:
 *
 * 1. **Which hue a member is drawn in.** The API stores one of the six painted
 *    `MEMBER_COLORS`, which are chart colours — none of them carries 12 px
 *    initials at 4.5:1 (spec §6). Every one of them has an accessible sibling
 *    at the same index in `memberAvatarColors`, and that is what an avatar is
 *    filled with. A stored value that is not one of the six — an older row, a
 *    hand-edited database — falls back to the hashed hue, so a face is never
 *    blank.
 * 2. **Who this reader may remove.** Only an owner, and never themselves: the
 *    API answers `cannot_remove_self` for that, and the way out of your own
 *    household is "leave", which hands the role on (spec §3.2).
 */

/** The accessible sibling of a stored member colour, by position. */
export function avatarColorFor(storedColor: string, seed: string): string {
  const index = memberColors.indexOf(storedColor as (typeof memberColors)[number]);
  if (index < 0) return memberAvatarColorFor(seed);
  return memberAvatarColors[index] ?? memberAvatarColorFor(seed);
}

export type MemberRole = 'owner' | 'member';

/** One row of `households.members`, in the shape this module needs. */
export interface MemberProfileShape {
  readonly id: string;
  readonly name: string;
  readonly avatarColor: string;
  readonly role: MemberRole;
  readonly points: number;
}

export interface MemberRow {
  readonly memberId: string;
  readonly name: string;
  /** Already the accessible hue; hand it straight to `Avatar`. */
  readonly color: string;
  readonly isOwner: boolean;
  readonly isYou: boolean;
  readonly points: number;
  /** Whether this reader may remove this person. */
  readonly removable: boolean;
}

export interface MemberRowsInput {
  /** As `households.members` returns them: active only, oldest first. */
  readonly members: readonly MemberProfileShape[];
  /** The reader's own membership id, or `null` while it is still loading. */
  readonly viewerMemberId: string | null;
}

/**
 * The rows, in the order the API listed them — by tenure, which puts the
 * founder at the top and everybody else in the order they arrived. Sorting by
 * points was considered and rejected: a list of housemates that reorders itself
 * when somebody logs a chore is a leaderboard, and spec §1 asks this product
 * not to be one.
 */
export function buildMemberRows(input: MemberRowsInput): MemberRow[] {
  const viewer = input.members.find((member) => member.id === input.viewerMemberId) ?? null;
  const viewerIsOwner = viewer?.role === 'owner';

  return input.members.map((member) => ({
    memberId: member.id,
    name: member.name,
    color: avatarColorFor(member.avatarColor, member.id),
    isOwner: member.role === 'owner',
    isYou: member.id === input.viewerMemberId,
    points: member.points,
    removable: viewerIsOwner && member.id !== input.viewerMemberId,
  }));
}

/**
 * Whether the reader is the only owner left standing.
 *
 * Not a refusal — leaving is never blocked, and an owner on the way out hands
 * the role to the longest-standing member (spec §3.2). It is a *sentence*: the
 * leave confirmation says who will be looking after the house afterwards, so
 * nobody discovers it from the other side.
 */
export function heirAfterLeaving(rows: readonly MemberRow[]): MemberRow | null {
  const leaver = rows.find((row) => row.isYou) ?? null;
  if (leaver === null || !leaver.isOwner) return null;
  return rows.find((row) => !row.isYou) ?? null;
}
