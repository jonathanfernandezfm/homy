import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import * as schema from '../../src/platform/db/schema.js';
import type { Database } from '../../src/platform/db/types.js';
import { createTestDatabase, type TestDatabase } from '../support/database.js';
import { makeHousehold, makeMember, makeUser } from '../support/factories.js';

let testDb: TestDatabase;
let db: Database;

beforeAll(async () => {
  testDb = await createTestDatabase();
  db = testDb.db;
});
afterAll(async () => {
  await testDb.close();
});
beforeEach(async () => {
  await testDb.reset();
});

describe('database schema', () => {
  it('stores a household with its invite code and defaults', async () => {
    const household = await makeHousehold(db, { name: 'Casa Verde', timezone: 'Europe/Madrid' });

    expect(household.plan).toBe('free');
    expect(household.streakThreshold).toBe(3);
    expect(household.defaultReminderTime).toBe('09:00');
    expect(household.createdAt).toBeInstanceOf(Date);
  });

  it('gives a new user the cozy profile defaults', async () => {
    const user = await makeUser(db, { name: 'Ada' });

    expect(user.avatarKey).toBe('cat');
    expect(user.avatarColor).toBe('#6E8740');
    expect(user.locale).toBe('en');
  });

  it('refuses a duplicate invite code', async () => {
    await makeHousehold(db, { inviteCode: 'ABC23456' });

    await expect(makeHousehold(db, { inviteCode: 'ABC23456' })).rejects.toThrow();
  });

  it('refuses the same user joining one household twice', async () => {
    const household = await makeHousehold(db);
    const user = await makeUser(db);
    await makeMember(db, { householdId: household.id, userId: user.id });

    await expect(makeMember(db, { householdId: household.id, userId: user.id })).rejects.toThrow();
  });

  it('allows one user in several households', async () => {
    const user = await makeUser(db);
    const first = await makeHousehold(db);
    const second = await makeHousehold(db);

    await makeMember(db, { householdId: first.id, userId: user.id });
    await expect(
      makeMember(db, { householdId: second.id, userId: user.id }),
    ).resolves.toMatchObject({ userId: user.id });
  });

  it('allows at most one open task per chore but any number of done ones', async () => {
    const household = await makeHousehold(db);
    const [chore] = await db
      .insert(schema.chore)
      .values({
        id: 'chore-1',
        householdId: household.id,
        name: 'Dishes',
        iconKey: 'dishes',
        area: 'kitchen',
        points: 10,
        qrToken: 'tokenAAAAAAAAAAAA',
        assignment: { mode: 'anyone' },
      })
      .returning();
    if (chore === undefined) throw new Error('chore was not inserted');

    const openTask = {
      householdId: household.id,
      choreId: chore.id,
      dueOn: '2026-09-19' as never,
      status: 'open' as const,
    };

    await db.insert(schema.task).values({ id: 'task-1', ...openTask });
    await db.insert(schema.task).values({ id: 'task-2', ...openTask, status: 'done' });
    await db.insert(schema.task).values({ id: 'task-3', ...openTask, status: 'done' });

    await expect(db.insert(schema.task).values({ id: 'task-4', ...openTask })).rejects.toThrow();
  });

  it('refuses to delete a user who still belongs to a household', async () => {
    const household = await makeHousehold(db);
    const user = await makeUser(db);
    await makeMember(db, { householdId: household.id, userId: user.id });

    // Memberships carry the whole history of who did what; a deleted account
    // must not silently take the household's chore log and points with it.
    await expect(db.delete(schema.user).where(eq(schema.user.id, user.id))).rejects.toThrow();
    expect(await db.select().from(schema.membership)).toHaveLength(1);
    expect(await db.select().from(schema.user)).toHaveLength(1);
  });

  it('still lets a user with no membership go', async () => {
    const user = await makeUser(db);

    await db.delete(schema.user).where(eq(schema.user.id, user.id));

    expect(await db.select().from(schema.user)).toHaveLength(0);
  });

  it('still cascades a user deletion into the tables better-auth owns', async () => {
    const user = await makeUser(db);
    await db.insert(schema.session).values({
      id: 'session-1',
      token: 'token-1',
      userId: user.id,
      expiresAt: new Date('2026-09-20T10:00:00.000Z'),
    });
    await db.insert(schema.account).values({
      id: 'account-1',
      accountId: user.id,
      providerId: 'credential',
      userId: user.id,
    });

    await db.delete(schema.user).where(eq(schema.user.id, user.id));

    expect(await db.select().from(schema.session)).toHaveLength(0);
    expect(await db.select().from(schema.account)).toHaveLength(0);
  });

  it('cascades household deletion to its memberships', async () => {
    const household = await makeHousehold(db);
    const user = await makeUser(db);
    await makeMember(db, { householdId: household.id, userId: user.id });

    await db.delete(schema.household);

    expect(await db.select().from(schema.membership)).toHaveLength(0);
  });
});
