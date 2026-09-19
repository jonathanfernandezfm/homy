import { INVITE_CODE_LENGTH, type MemberColor } from '@homy/domain';
import * as schema from '../../src/platform/db/schema.js';
import type { Database } from '../../src/platform/db/types.js';
import { createFakeIds } from '../../src/platform/ids.js';

const ids = createFakeIds('row');

function nextId(prefix: string): string {
  return `${prefix}-${ids.next()}`;
}

function inserted<Row>(rows: Row[], what: string): Row {
  const row = rows[0];
  if (row === undefined) throw new Error(`Failed to insert ${what}`);
  return row;
}

export interface UserOverrides {
  id?: string;
  name?: string;
  email?: string;
  avatarColor?: MemberColor;
  locale?: string;
}

export async function makeUser(db: Database, overrides: UserOverrides = {}) {
  const id = overrides.id ?? nextId('user');
  const rows = await db
    .insert(schema.user)
    .values({
      id,
      name: overrides.name ?? 'Test Person',
      email: overrides.email ?? `${id}@homy.test`,
      ...(overrides.avatarColor === undefined ? {} : { avatarColor: overrides.avatarColor }),
      ...(overrides.locale === undefined ? {} : { locale: overrides.locale }),
    })
    .returning();
  return inserted(rows, 'user');
}

export interface HouseholdOverrides {
  id?: string;
  name?: string;
  timezone?: string;
  inviteCode?: string;
}

export async function makeHousehold(db: Database, overrides: HouseholdOverrides = {}) {
  const id = overrides.id ?? nextId('household');
  const rows = await db
    .insert(schema.household)
    .values({
      id,
      name: overrides.name ?? 'Test Household',
      timezone: overrides.timezone ?? 'Europe/Madrid',
      inviteCode:
        overrides.inviteCode ??
        id
          .slice(-INVITE_CODE_LENGTH)
          .padStart(INVITE_CODE_LENGTH, 'X')
          .toUpperCase()
          .replace(/[^A-Z0-9]/g, 'X'),
    })
    .returning();
  return inserted(rows, 'household');
}

export interface MemberOverrides {
  id?: string;
  householdId: string;
  userId: string;
  role?: schema.MembershipRole;
  joinedAt?: Date;
  leftAt?: Date | null;
}

export async function makeMember(db: Database, overrides: MemberOverrides) {
  const rows = await db
    .insert(schema.membership)
    .values({
      id: overrides.id ?? nextId('member'),
      householdId: overrides.householdId,
      userId: overrides.userId,
      role: overrides.role ?? 'member',
      ...(overrides.joinedAt === undefined ? {} : { joinedAt: overrides.joinedAt }),
      leftAt: overrides.leftAt ?? null,
    })
    .returning();
  return inserted(rows, 'membership');
}
