import { and, asc, eq, isNull, sql } from 'drizzle-orm';
import { membership, pointsEntry, user } from '../../platform/db/schema.js';
import type { Database } from '../../platform/db/types.js';
import type {
  MemberProfile,
  MemberRecord,
  MemberRepository,
  NewMember,
} from '../application/ports.js';

function first<T>(rows: T[]): T | null {
  return rows[0] ?? null;
}

function required<T>(row: T | null, what: string): T {
  if (row === null) throw new Error(`Expected ${what} to exist`);
  return row;
}

const memberColumns = {
  id: membership.id,
  householdId: membership.householdId,
  userId: membership.userId,
  role: membership.role,
  joinedAt: membership.joinedAt,
  leftAt: membership.leftAt,
};

export function createMemberRepository(db: Database): MemberRepository {
  return {
    async insert(values: NewMember): Promise<MemberRecord> {
      const rows = await db.insert(membership).values(values).returning(memberColumns);
      return required(first(rows), 'the inserted membership');
    },

    async findById(id) {
      return first(
        await db.select(memberColumns).from(membership).where(eq(membership.id, id)).limit(1),
      );
    },

    async findByHouseholdAndUser(householdId, userId) {
      return first(
        await db
          .select(memberColumns)
          .from(membership)
          .where(and(eq(membership.householdId, householdId), eq(membership.userId, userId)))
          .limit(1),
      );
    },

    async lockById(id) {
      // `no key update`, never `update`: a `points_entry`, `chore_log` or `task`
      // referencing this membership takes a foreign-key `key share` lock on it,
      // which `for update` would block and `for no key update` does not. Nothing
      // that takes this lock changes the membership's key columns (spec §9).
      return first(
        await db
          .select(memberColumns)
          .from(membership)
          .where(eq(membership.id, id))
          .limit(1)
          .for('no key update'),
      );
    },

    async listActive(householdId) {
      return db
        .select(memberColumns)
        .from(membership)
        .where(and(eq(membership.householdId, householdId), isNull(membership.leftAt)))
        .orderBy(asc(membership.joinedAt), asc(membership.id));
    },

    async listProfiles(householdId): Promise<MemberProfile[]> {
      const balances = db
        .select({
          memberId: pointsEntry.memberId,
          points: sql<number>`coalesce(sum(${pointsEntry.delta}), 0)`.mapWith(Number).as('points'),
        })
        .from(pointsEntry)
        .groupBy(pointsEntry.memberId)
        .as('balances');

      return db
        .select({
          id: membership.id,
          userId: membership.userId,
          name: user.name,
          avatarKey: user.avatarKey,
          avatarColor: user.avatarColor,
          role: membership.role,
          joinedAt: membership.joinedAt,
          points: sql<number>`coalesce(${balances.points}, 0)`.mapWith(Number),
        })
        .from(membership)
        .innerJoin(user, eq(user.id, membership.userId))
        .leftJoin(balances, eq(balances.memberId, membership.id))
        .where(and(eq(membership.householdId, householdId), isNull(membership.leftAt)))
        .orderBy(asc(membership.joinedAt), asc(membership.id));
    },

    async setRole(id, role) {
      await db.update(membership).set({ role }).where(eq(membership.id, id));
    },

    async markLeft(id, leftAt) {
      await db.update(membership).set({ leftAt }).where(eq(membership.id, id));
    },

    async reactivate(id, joinedAt, role) {
      const rows = await db
        .update(membership)
        .set({ leftAt: null, joinedAt, role })
        .where(eq(membership.id, id))
        .returning(memberColumns);
      return required(first(rows), 'the reactivated membership');
    },
  };
}
