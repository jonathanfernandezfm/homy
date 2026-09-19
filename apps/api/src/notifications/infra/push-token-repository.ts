import { and, eq, inArray } from 'drizzle-orm';
import { pushToken } from '../../platform/db/schema.js';
import type { Database } from '../../platform/db/types.js';
import type { NewPushToken, PushTokenRecord, PushTokenRepository } from '../application/ports.js';

function first<T>(rows: T[]): T | null {
  return rows[0] ?? null;
}

function required<T>(row: T | null, what: string): T {
  if (row === null) throw new Error(`Expected ${what} to exist`);
  return row;
}

export function createPushTokenRepository(db: Database): PushTokenRepository {
  return {
    async register({ id, userId, token, platform, now }: NewPushToken): Promise<PushTokenRecord> {
      // The token is unique, so the conflict is the whole point: the row already
      // in the table wins its id and creation date and changes hands.
      const rows = await db
        .insert(pushToken)
        .values({ id, userId, token, platform, createdAt: now, lastSeenAt: now })
        .onConflictDoUpdate({
          target: pushToken.token,
          set: { userId, platform, lastSeenAt: now },
        })
        .returning();
      return required(first(rows), 'the registered push token');
    },

    async unregister(userId, token) {
      // Scoped to the owner: signing out of one account must not silence a
      // device somebody else has since registered.
      await db
        .delete(pushToken)
        .where(and(eq(pushToken.userId, userId), eq(pushToken.token, token)));
    },

    async deleteByToken(token) {
      await db.delete(pushToken).where(eq(pushToken.token, token));
    },

    async listForUsers(userIds) {
      if (userIds.length === 0) return [];
      return db
        .select()
        .from(pushToken)
        .where(inArray(pushToken.userId, [...userIds]));
    },
  };
}
