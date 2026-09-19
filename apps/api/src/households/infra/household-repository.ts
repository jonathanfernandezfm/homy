import { and, asc, count, eq, isNull } from 'drizzle-orm';
import { household, membership } from '../../platform/db/schema.js';
import type { Database } from '../../platform/db/types.js';
import type {
  HouseholdPatch,
  HouseholdRecord,
  HouseholdRepository,
  HouseholdSummary,
  NewHousehold,
} from '../application/ports.js';

function first<T>(rows: T[]): T | null {
  return rows[0] ?? null;
}

function required<T>(row: T | null, what: string): T {
  if (row === null) throw new Error(`Expected ${what} to exist`);
  return row;
}

export function createHouseholdRepository(db: Database): HouseholdRepository {
  return {
    async insert(values: NewHousehold): Promise<HouseholdRecord> {
      const rows = await db.insert(household).values(values).returning();
      return required(first(rows), 'the inserted household');
    },

    async findById(id) {
      return first(await db.select().from(household).where(eq(household.id, id)).limit(1));
    },

    async findByInviteCode(inviteCode) {
      return first(
        await db.select().from(household).where(eq(household.inviteCode, inviteCode)).limit(1),
      );
    },

    async update(id, patch: HouseholdPatch) {
      if (Object.keys(patch).length === 0) return this.findById(id);
      const rows = await db.update(household).set(patch).where(eq(household.id, id)).returning();
      return first(rows);
    },

    async setInviteCode(id, inviteCode) {
      return first(
        await db.update(household).set({ inviteCode }).where(eq(household.id, id)).returning(),
      );
    },

    async listForUser(userId): Promise<HouseholdSummary[]> {
      const activeMembers = db
        .select({ householdId: membership.householdId, total: count().as('total') })
        .from(membership)
        .where(isNull(membership.leftAt))
        .groupBy(membership.householdId)
        .as('active_members');

      return db
        .select({
          id: household.id,
          name: household.name,
          timezone: household.timezone,
          role: membership.role,
          memberCount: activeMembers.total,
          joinedAt: membership.joinedAt,
        })
        .from(membership)
        .innerJoin(household, eq(household.id, membership.householdId))
        .innerJoin(activeMembers, eq(activeMembers.householdId, household.id))
        .where(and(eq(membership.userId, userId), isNull(membership.leftAt)))
        .orderBy(asc(membership.joinedAt), asc(household.id));
    },
  };
}
