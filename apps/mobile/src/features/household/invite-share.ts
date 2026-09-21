import { formatInviteCode } from '@hofy/domain';
import type { TFunction } from 'i18next';

/**
 * The invite code, in the two forms it leaves the screen in.
 *
 * On screen it is `XXXX-XXXX`, because eight characters in a row cannot be read
 * aloud across a kitchen. In a message it needs a sentence around it, or the
 * person receiving it gets eight letters from a housemate with no idea what
 * they are for.
 *
 * Takes `t` rather than building English here, the same way `feed-labels.ts`
 * does: the message is copy, and copy belongs with the translator. That also
 * keeps it testable with nothing but a fake `t`.
 */

/** `ABCDEFGH` → `ABCD-EFGH`; anything that is not a code is handed back as is. */
export function displayInviteCode(code: string): string {
  return formatInviteCode(code);
}

export interface InviteShareInput {
  readonly householdName: string;
  readonly code: string;
}

/**
 * What lands in a chat when somebody taps Share.
 *
 * The code travels in its display form: it is what the person will type, it is
 * what the screen they typed it on shows, and the API forgives the dash anyway
 * (`normalizeInviteCode`).
 */
export function inviteShareMessage(t: TFunction, input: InviteShareInput): string {
  return t('household.shareMessage', {
    household: input.householdName,
    code: displayInviteCode(input.code),
  });
}

/**
 * What the clipboard gets.
 *
 * The bare code, not the sentence: copying is what somebody does immediately
 * before pasting it into the field on the other phone, and a paragraph pasted
 * into an eight-character field is a wrong answer. (Sharing, which goes into a
 * conversation, gets the sentence.)
 */
export function inviteClipboardText(code: string): string {
  return displayInviteCode(code);
}
