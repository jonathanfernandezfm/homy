import { and, asc, eq, inArray } from 'drizzle-orm';
import { reaction } from '../../platform/db/schema.js';
import type { Database } from '../../platform/db/types.js';
import type { NewReaction, ReactionRecord, ReactionRepository } from '../application/ports.js';

function first<T>(rows: T[]): T | null {
  return rows[0] ?? null;
}

function required<T>(row: T | null, what: string): T {
  if (row === null) throw new Error(`Expected ${what} to exist`);
  return row;
}

export function createReactionRepository(db: Database): ReactionRepository {
  return {
    async insert(values: NewReaction): Promise<ReactionRecord> {
      const rows = await db.insert(reaction).values(values).returning();
      return required(first(rows), 'the inserted reaction');
    },

    async findByLogAndMember(logId, memberId) {
      return first(
        await db
          .select()
          .from(reaction)
          .where(and(eq(reaction.logId, logId), eq(reaction.memberId, memberId)))
          .limit(1),
      );
    },

    async updateEmoji(id, emoji) {
      return first(await db.update(reaction).set({ emoji }).where(eq(reaction.id, id)).returning());
    },

    async deleteById(id) {
      await db.delete(reaction).where(eq(reaction.id, id));
    },

    async listForLogs(logIds) {
      if (logIds.length === 0) return [];
      return db
        .select()
        .from(reaction)
        .where(inArray(reaction.logId, [...logIds]))
        .orderBy(asc(reaction.createdAt), asc(reaction.id));
    },
  };
}
