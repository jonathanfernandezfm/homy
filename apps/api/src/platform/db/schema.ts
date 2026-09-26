import type {
  Assignment,
  AvatarKey,
  ChoreArea,
  IconKey,
  LocalDate,
  LocalTime,
  LogSource,
  MemberColor,
  Plan,
  ReactionEmoji,
  Recurrence,
} from '@homy/domain';
import { sql } from 'drizzle-orm';
import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

const id = () => text('id').primaryKey();
const instant = (name: string) => timestamp(name, { withTimezone: true, mode: 'date' });
const localDate = (name: string) => date(name, { mode: 'string' }).$type<LocalDate>();
/** `HH:mm` wall-clock, stored as text because it has no date and no zone. */
const localTime = (name: string) => text(name).$type<LocalTime>();

// ---------------------------------------------------------------------------
// better-auth owns the four tables below. Column *property* names must match
// better-auth's field names exactly; the SQL column names are ours to pick.
// ---------------------------------------------------------------------------

export const user = pgTable('user', {
  id: id(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: boolean('email_verified').notNull().default(false),
  image: text('image'),
  // Homy profile, defaulted so a freshly signed-up user already renders.
  avatarKey: text('avatar_key').$type<AvatarKey>().notNull().default('cat'),
  avatarColor: text('avatar_color').$type<MemberColor>().notNull().default('#6E8740'),
  locale: text('locale').notNull().default('en'),
  createdAt: instant('created_at').notNull().defaultNow(),
  updatedAt: instant('updated_at')
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

export const session = pgTable(
  'session',
  {
    id: id(),
    token: text('token').notNull().unique(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    expiresAt: instant('expires_at').notNull(),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    createdAt: instant('created_at').notNull().defaultNow(),
    updatedAt: instant('updated_at').notNull().defaultNow(),
  },
  (table) => [index('session_user_idx').on(table.userId)],
);

export const account = pgTable(
  'account',
  {
    id: id(),
    accountId: text('account_id').notNull(),
    providerId: text('provider_id').notNull(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    accessToken: text('access_token'),
    refreshToken: text('refresh_token'),
    idToken: text('id_token'),
    accessTokenExpiresAt: instant('access_token_expires_at'),
    refreshTokenExpiresAt: instant('refresh_token_expires_at'),
    scope: text('scope'),
    password: text('password'),
    createdAt: instant('created_at').notNull().defaultNow(),
    updatedAt: instant('updated_at').notNull().defaultNow(),
  },
  (table) => [index('account_user_idx').on(table.userId)],
);

export const verification = pgTable(
  'verification',
  {
    id: id(),
    identifier: text('identifier').notNull(),
    value: text('value').notNull(),
    expiresAt: instant('expires_at').notNull(),
    createdAt: instant('created_at').notNull().defaultNow(),
    updatedAt: instant('updated_at').notNull().defaultNow(),
  },
  (table) => [index('verification_identifier_idx').on(table.identifier)],
);

// ---------------------------------------------------------------------------
// Homy
// ---------------------------------------------------------------------------

export const household = pgTable('household', {
  id: id(),
  name: text('name').notNull(),
  /** IANA zone; every "local date" in this household is resolved through it. */
  timezone: text('timezone').notNull(),
  inviteCode: text('invite_code').notNull().unique(),
  plan: text('plan').$type<Plan>().notNull().default('free'),
  streakThreshold: integer('streak_threshold').notNull().default(3),
  defaultReminderTime: localTime('default_reminder_time').notNull().default('09:00'),
  createdAt: instant('created_at').notNull().defaultNow(),
});

export const MEMBERSHIP_ROLES = ['owner', 'member'] as const;
export type MembershipRole = (typeof MEMBERSHIP_ROLES)[number];

export const membership = pgTable(
  'membership',
  {
    id: id(),
    householdId: text('household_id')
      .notNull()
      .references(() => household.id, { onDelete: 'cascade' }),
    /**
     * `restrict`, not `cascade`: a membership is the root of that person's
     * chore log and points, which are the household's history and not theirs
     * alone. Deleting the account has to deal with the membership first.
     */
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'restrict' }),
    role: text('role').$type<MembershipRole>().notNull().default('member'),
    joinedAt: instant('joined_at').notNull().defaultNow(),
    /** Set when the member leaves; re-joining clears it again. */
    leftAt: instant('left_at'),
    notifyActivity: boolean('notify_activity').notNull().default(true),
    notifyReminders: boolean('notify_reminders').notNull().default(true),
    notifyFairness: boolean('notify_fairness').notNull().default(true),
    notifyKudos: boolean('notify_kudos').notNull().default(true),
  },
  (table) => [
    uniqueIndex('membership_household_user_key').on(table.householdId, table.userId),
    index('membership_user_idx').on(table.userId),
  ],
);

export const chore = pgTable(
  'chore',
  {
    id: id(),
    householdId: text('household_id')
      .notNull()
      .references(() => household.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    iconKey: text('icon_key').$type<IconKey>().notNull(),
    area: text('area').$type<ChoreArea>().notNull(),
    points: integer('points').notNull(),
    /** Unguessable per-chore token printed on stickers; see `@homy/domain` QR rules. */
    qrToken: text('qr_token').notNull().unique(),
    recurrence: jsonb('recurrence').$type<Recurrence>(),
    assignment: jsonb('assignment').$type<Assignment>().notNull(),
    rotationCursor: integer('rotation_cursor').notNull().default(0),
    rotationAnchor: localDate('rotation_anchor'),
    reminderTime: localTime('reminder_time'),
    isFavorite: boolean('is_favorite').notNull().default(false),
    sortOrder: integer('sort_order').notNull().default(0),
    archivedAt: instant('archived_at'),
    /** Set when the chore was seeded from the shared catalog. */
    catalogKey: text('catalog_key'),
    createdAt: instant('created_at').notNull().defaultNow(),
  },
  (table) => [index('chore_household_idx').on(table.householdId)],
);

export const TASK_STATUSES = ['open', 'done'] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export const task = pgTable(
  'task',
  {
    id: id(),
    householdId: text('household_id')
      .notNull()
      .references(() => household.id, { onDelete: 'cascade' }),
    choreId: text('chore_id')
      .notNull()
      .references(() => chore.id, { onDelete: 'cascade' }),
    dueOn: localDate('due_on').notNull(),
    /**
     * The slot the task was due on before a plan first pulled it into a day.
     * Completing it still covers that slot, so the next one is not repeated.
     */
    scheduledDueOn: localDate('scheduled_due_on'),
    assigneeId: text('assignee_id').references(() => membership.id, { onDelete: 'set null' }),
    status: text('status').$type<TaskStatus>().notNull().default('open'),
    passedFromId: text('passed_from_id').references(() => membership.id, { onDelete: 'set null' }),
    passCost: integer('pass_cost'),
    /**
     * No foreign key: `chore_log.task_id` already points the other way and a
     * cycle would make both tables impossible to insert into independently.
     */
    completedLogId: text('completed_log_id'),
    lastRemindedOn: localDate('last_reminded_on'),
    createdAt: instant('created_at').notNull().defaultNow(),
  },
  (table) => [
    // "At most one open task per chore" — the whole scheduler relies on it.
    uniqueIndex('task_one_open_per_chore').on(table.choreId).where(sql`${table.status} = 'open'`),
    index('task_household_due_idx').on(table.householdId, table.status, table.dueOn),
    index('task_assignee_idx').on(table.assigneeId),
  ],
);

export const choreLog = pgTable(
  'chore_log',
  {
    id: id(),
    householdId: text('household_id')
      .notNull()
      .references(() => household.id, { onDelete: 'cascade' }),
    choreId: text('chore_id')
      .notNull()
      .references(() => chore.id, { onDelete: 'cascade' }),
    memberId: text('member_id')
      .notNull()
      .references(() => membership.id, { onDelete: 'cascade' }),
    doneAt: instant('done_at').notNull(),
    source: text('source').$type<LogSource>().notNull(),
    taskId: text('task_id').references(() => task.id, { onDelete: 'set null' }),
    points: integer('points').notNull(),
    passBonus: integer('pass_bonus').notNull().default(0),
    undoneAt: instant('undone_at'),
    createdAt: instant('created_at').notNull().defaultNow(),
  },
  (table) => [
    index('chore_log_household_done_idx').on(table.householdId, table.doneAt),
    index('chore_log_member_idx').on(table.memberId),
    index('chore_log_chore_idx').on(table.choreId),
  ],
);

export const POINTS_REASONS = ['chore_log', 'pass_spent', 'pass_bonus', 'undo'] as const;
export type PointsReason = (typeof POINTS_REASONS)[number];

export const pointsEntry = pgTable(
  'points_entry',
  {
    id: id(),
    householdId: text('household_id')
      .notNull()
      .references(() => household.id, { onDelete: 'cascade' }),
    memberId: text('member_id')
      .notNull()
      .references(() => membership.id, { onDelete: 'cascade' }),
    delta: integer('delta').notNull(),
    reason: text('reason').$type<PointsReason>().notNull(),
    /** Id of the log or task that caused the entry. */
    refId: text('ref_id'),
    createdAt: instant('created_at').notNull().defaultNow(),
  },
  (table) => [
    index('points_entry_member_idx').on(table.memberId),
    index('points_entry_household_idx').on(table.householdId, table.createdAt),
  ],
);

export const reaction = pgTable(
  'reaction',
  {
    id: id(),
    logId: text('log_id')
      .notNull()
      .references(() => choreLog.id, { onDelete: 'cascade' }),
    memberId: text('member_id')
      .notNull()
      .references(() => membership.id, { onDelete: 'cascade' }),
    emoji: text('emoji').$type<ReactionEmoji>().notNull(),
    createdAt: instant('created_at').notNull().defaultNow(),
  },
  (table) => [uniqueIndex('reaction_log_member_key').on(table.logId, table.memberId)],
);

export const PUSH_PLATFORMS = ['ios', 'android', 'web'] as const;
export type PushPlatform = (typeof PUSH_PLATFORMS)[number];

export const pushToken = pgTable(
  'push_token',
  {
    id: id(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    token: text('token').notNull().unique(),
    platform: text('platform').$type<PushPlatform>().notNull(),
    createdAt: instant('created_at').notNull().defaultNow(),
    lastSeenAt: instant('last_seen_at').notNull().defaultNow(),
  },
  (table) => [index('push_token_user_idx').on(table.userId)],
);

/**
 * A browser's standard Web Push subscription (RFC 8030/8291), the web build's
 * counterpart of `push_token`. Its own table rather than a `web` row there: a
 * subscription is an endpoint *and* two keys, and the endpoint is a URL this
 * API POSTs to, which an opaque Expo token never is.
 */
export const webPushSubscription = pgTable(
  'web_push_subscription',
  {
    id: id(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    endpoint: text('endpoint').notNull().unique(),
    /** The browser's P-256 public key, base64url; the payload is encrypted to it. */
    p256dh: text('p256dh').notNull(),
    /** The 16-byte auth secret, base64url. */
    auth: text('auth').notNull(),
    createdAt: instant('created_at').notNull().defaultNow(),
    lastSeenAt: instant('last_seen_at').notNull().defaultNow(),
  },
  (table) => [index('web_push_subscription_user_idx').on(table.userId)],
);

export type UserRow = typeof user.$inferSelect;
export type HouseholdRow = typeof household.$inferSelect;
export type MembershipRow = typeof membership.$inferSelect;
export type ChoreRow = typeof chore.$inferSelect;
export type TaskRow = typeof task.$inferSelect;
export type ChoreLogRow = typeof choreLog.$inferSelect;
export type PointsEntryRow = typeof pointsEntry.$inferSelect;
export type ReactionRow = typeof reaction.$inferSelect;
export type PushTokenRow = typeof pushToken.$inferSelect;
export type WebPushSubscriptionRow = typeof webPushSubscription.$inferSelect;
