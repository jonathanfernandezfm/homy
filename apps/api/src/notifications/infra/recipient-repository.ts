import { and, asc, eq, isNull } from 'drizzle-orm';
import { membership, user } from '../../platform/db/schema.js';
import type { Database } from '../../platform/db/types.js';
import type { NotificationPrefs, Recipient, RecipientRepository } from '../application/ports.js';

function first<T>(rows: T[]): T | null {
  return rows[0] ?? null;
}

/** A membership plus the two things a notification needs: language and switches. */
const recipientColumns = {
  memberId: membership.id,
  userId: membership.userId,
  name: user.name,
  locale: user.locale,
  notifyActivity: membership.notifyActivity,
  notifyReminders: membership.notifyReminders,
  notifyFairness: membership.notifyFairness,
  notifyKudos: membership.notifyKudos,
};

export function createRecipientRepository(db: Database): RecipientRepository {
  return {
    async findByMemberId(memberId): Promise<Recipient | null> {
      return first(
        await db
          .select(recipientColumns)
          .from(membership)
          .innerJoin(user, eq(user.id, membership.userId))
          .where(eq(membership.id, memberId))
          .limit(1),
      );
    },

    async listActive(householdId): Promise<Recipient[]> {
      return db
        .select(recipientColumns)
        .from(membership)
        .innerJoin(user, eq(user.id, membership.userId))
        .where(and(eq(membership.householdId, householdId), isNull(membership.leftAt)))
        .orderBy(asc(membership.joinedAt), asc(membership.id));
    },

    async updatePrefs(memberId, patch: Partial<NotificationPrefs>): Promise<Recipient | null> {
      if (Object.keys(patch).length > 0) {
        await db.update(membership).set(patch).where(eq(membership.id, memberId));
      }
      return this.findByMemberId(memberId);
    },
  };
}
