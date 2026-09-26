import { and, eq, inArray } from 'drizzle-orm';
import { webPushSubscription } from '../../platform/db/schema.js';
import type { Database } from '../../platform/db/types.js';
import type {
  NewWebPushSubscription,
  WebPushSubscriptionRecord,
  WebPushSubscriptionRepository,
} from '../application/ports.js';

export function createWebPushSubscriptionRepository(db: Database): WebPushSubscriptionRepository {
  return {
    async register(subscription: NewWebPushSubscription): Promise<WebPushSubscriptionRecord> {
      const { id, userId, endpoint, p256dh, auth, now } = subscription;
      // The endpoint is unique, so the conflict is the whole point, as with a
      // device token: the row keeps its id and creation date and changes
      // hands, so a browser somebody else signs into stops receiving the
      // previous account's household. The keys are taken fresh too — a
      // browser may rotate them behind the same endpoint.
      const rows = await db
        .insert(webPushSubscription)
        .values({ id, userId, endpoint, p256dh, auth, createdAt: now, lastSeenAt: now })
        .onConflictDoUpdate({
          target: webPushSubscription.endpoint,
          set: { userId, p256dh, auth, lastSeenAt: now },
        })
        .returning();
      const row = rows[0];
      if (row === undefined) throw new Error('Expected the registered subscription to exist');
      return row;
    },

    async unregister(userId, endpoint) {
      // Scoped to the owner: signing out of one account must not silence a
      // browser somebody else has since subscribed.
      await db
        .delete(webPushSubscription)
        .where(
          and(eq(webPushSubscription.userId, userId), eq(webPushSubscription.endpoint, endpoint)),
        );
    },

    async deleteByEndpoint(endpoint) {
      await db.delete(webPushSubscription).where(eq(webPushSubscription.endpoint, endpoint));
    },

    async listForUsers(userIds) {
      if (userIds.length === 0) return [];
      return db
        .select()
        .from(webPushSubscription)
        .where(inArray(webPushSubscription.userId, [...userIds]));
    },
  };
}
