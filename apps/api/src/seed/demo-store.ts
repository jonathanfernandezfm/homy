import { eq, inArray } from 'drizzle-orm';
import { household, membership, user } from '../platform/db/schema.js';
import type { Database } from '../platform/db/types.js';

/** The demo household, by name. Nothing else is ever created or removed. */
export const DEMO_HOUSEHOLD_NAME = 'Casa Demo';

/**
 * The three accounts the demo owns. `--reset` is scoped to exactly these
 * addresses and to households they are members of *and* that carry the demo
 * name: a developer's own data lives in the same database and must survive.
 */
export const DEMO_EMAILS = ['ana@hofy.test', 'luis@hofy.test', 'mia@hofy.test'] as const;

export interface DemoHouseholdRow {
  readonly id: string;
  readonly name: string;
  readonly inviteCode: string;
}

/**
 * Households that are the demo's to delete: named like the demo, and every
 * membership row they have ever had — the departures included — belongs to one
 * of the three demo accounts.
 *
 * "Ever had" rather than "currently has" is the whole point. Somebody real who
 * called their household Casa Demo and once let a demo account in still owns
 * every row in it; a single outsider, present or gone, puts the household out
 * of reach for good.
 */
async function listDemoHouseholds(db: Database): Promise<DemoHouseholdRow[]> {
  const candidates = await db
    .select({
      id: household.id,
      name: household.name,
      inviteCode: household.inviteCode,
    })
    .from(household)
    .where(eq(household.name, DEMO_HOUSEHOLD_NAME));
  if (candidates.length === 0) return [];

  const rows = await db
    .select({ householdId: membership.householdId, email: user.email })
    .from(membership)
    .innerJoin(user, eq(user.id, membership.userId))
    .where(
      inArray(
        membership.householdId,
        candidates.map((row) => row.id),
      ),
    );

  const demoEmails = new Set<string>(DEMO_EMAILS);
  const withDemo = new Set<string>();
  const withOutsiders = new Set<string>();
  for (const row of rows) {
    if (demoEmails.has(row.email)) withDemo.add(row.householdId);
    else withOutsiders.add(row.householdId);
  }

  // An empty household is nobody's demo either: the seed always leaves three
  // people in the one it made.
  return candidates.filter((row) => withDemo.has(row.id) && !withOutsiders.has(row.id));
}

export async function findDemoHousehold(db: Database): Promise<DemoHouseholdRow | null> {
  return (await listDemoHouseholds(db))[0] ?? null;
}

export interface ResetOutcome {
  readonly households: number;
  readonly users: number;
}

/**
 * Takes the demo back out again.
 *
 * Everything is decided before anything is written, and the writes then happen
 * in one transaction: a reset that refuses halfway leaves accounts behind with
 * no household, and the next seed dies at sign-up on an email that is already
 * taken.
 *
 * Inside the transaction the households go first so their memberships, chores,
 * tasks, logs and points cascade away with them; only then can the accounts go,
 * because a membership holds its user with `on delete restrict` (spec §3.2). A
 * demo account that is a member of anything else — still there or long gone —
 * is refused loudly rather than dragged out from under whatever is using it.
 */
export async function resetDemoData(db: Database): Promise<ResetOutcome> {
  const demoHouseholds = await listDemoHouseholds(db);
  const demoIds = new Set(demoHouseholds.map((row) => row.id));

  const accounts = await db
    .select({ id: user.id, email: user.email })
    .from(user)
    .where(inArray(user.email, [...DEMO_EMAILS]));

  const elsewhere =
    accounts.length === 0
      ? []
      : await db
          .select({ email: user.email, householdId: membership.householdId })
          .from(membership)
          .innerJoin(user, eq(user.id, membership.userId))
          .where(
            inArray(
              membership.userId,
              accounts.map((row) => row.id),
            ),
          );

  const trapped = elsewhere.filter((row) => !demoIds.has(row.householdId));
  if (trapped.length > 0) {
    const names = [...new Set(trapped.map((row) => row.email))].join(', ');
    throw new Error(
      `Refusing to delete ${names}: still a member of a household this seed did not create. Remove them there first.`,
    );
  }

  if (demoHouseholds.length === 0 && accounts.length === 0) return { households: 0, users: 0 };

  await db.transaction(async (tx) => {
    if (demoHouseholds.length > 0) {
      await tx.delete(household).where(inArray(household.id, [...demoIds]));
    }
    if (accounts.length > 0) {
      await tx.delete(user).where(
        inArray(
          user.id,
          accounts.map((row) => row.id),
        ),
      );
    }
  });

  return { households: demoHouseholds.length, users: accounts.length };
}
