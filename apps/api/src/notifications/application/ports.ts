import type { ReactionEmoji, ReminderTone } from '@homy/domain';
import type { PushPlatform } from '../../platform/db/schema.js';

/** The five things Homy ever pushes, and what a tap on each should open (spec §5). */
export type NotificationKind = 'activity' | 'streak_nudge' | 'pass' | 'kudos' | 'reminder';

/** Everything the app needs to deep-link from a tapped notification. */
export interface NotificationData {
  readonly kind: NotificationKind;
  readonly householdId: string;
  readonly choreId?: string;
  readonly taskId?: string;
  readonly logId?: string;
}

/** One notification, already written in one recipient's language. */
export interface PushMessage {
  readonly token: string;
  readonly title: string;
  readonly body: string;
  readonly data: NotificationData;
}

/**
 * The one way this API reaches a phone. Expo in production, the console when no
 * access token is configured, a recorder in tests — and a `send` that rejects is
 * never allowed to fail the use-case that caused it (spec §5).
 */
export interface PushSender {
  send(messages: readonly PushMessage[]): Promise<void>;
}

/** The name of a chore as stored: catalog chores carry a key, not a name. */
export interface ChoreName {
  readonly name: string;
  readonly catalogKey: string | null;
}

/**
 * What happened, in the shape the composer needs, before it is turned into
 * words. One variant per kind so no copy can reference a value it was not given.
 */
export type Notification =
  | {
      readonly kind: 'activity';
      readonly householdId: string;
      readonly choreId: string;
      readonly logId: string;
      readonly chore: ChoreName;
      readonly actorName: string;
      readonly points: number;
    }
  | {
      readonly kind: 'streak_nudge';
      readonly householdId: string;
      readonly choreId: string;
      readonly logId: string;
      readonly chore: ChoreName;
      readonly actorName: string;
      readonly streakLength: number;
    }
  | {
      readonly kind: 'pass';
      readonly householdId: string;
      readonly choreId: string;
      readonly taskId: string;
      readonly chore: ChoreName;
      readonly actorName: string;
      readonly cost: number;
    }
  | {
      readonly kind: 'kudos';
      readonly householdId: string;
      readonly choreId: string;
      readonly logId: string;
      readonly chore: ChoreName;
      readonly actorName: string;
      readonly emoji: ReactionEmoji;
    }
  | {
      readonly kind: 'reminder';
      readonly householdId: string;
      readonly choreId: string;
      readonly taskId: string;
      readonly chore: ChoreName;
      readonly tone: ReminderTone;
    };

export interface PushTokenRecord {
  readonly id: string;
  readonly userId: string;
  readonly token: string;
  readonly platform: PushPlatform;
  readonly createdAt: Date;
  readonly lastSeenAt: Date;
}

export interface NewPushToken {
  readonly id: string;
  readonly userId: string;
  readonly token: string;
  readonly platform: PushPlatform;
  readonly now: Date;
}

export interface PushTokenRepository {
  /**
   * A device token is unique to the device, not to the account: registering one
   * that another user already holds **moves** it, so a shared or handed-on phone
   * never keeps receiving the previous owner's household.
   */
  register(token: NewPushToken): Promise<PushTokenRecord>;
  /** Forgets the token only while it is still this user's. */
  unregister(userId: string, token: string): Promise<void>;
  /** Drops a token the push service rejected, whoever holds it. */
  deleteByToken(token: string): Promise<void>;
  listForUsers(userIds: readonly string[]): Promise<PushTokenRecord[]>;
}

/** The four switches on a membership (spec §5). */
export interface NotificationPrefs {
  readonly notifyActivity: boolean;
  readonly notifyReminders: boolean;
  readonly notifyFairness: boolean;
  readonly notifyKudos: boolean;
}

/** An active member, their preferences and the language they read in. */
export interface Recipient extends NotificationPrefs {
  readonly memberId: string;
  readonly userId: string;
  readonly name: string;
  readonly locale: string;
}

export interface RecipientRepository {
  findByMemberId(memberId: string): Promise<Recipient | null>;
  /** Active members of the household, oldest first; people who left are gone. */
  listActive(householdId: string): Promise<Recipient[]>;
  updatePrefs(memberId: string, patch: Partial<NotificationPrefs>): Promise<Recipient | null>;
}
