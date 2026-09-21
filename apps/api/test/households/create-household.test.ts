import { catalogNameKey, isQrToken } from '@hofy/domain';
import { eq } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { createHousehold } from '../../src/households/application/create-household.js';
import { chore } from '../../src/platform/db/schema.js';
import { makeUser } from '../support/factories.js';
import { useHarness } from '../support/harness.js';

const harness = useHarness();

describe('createHousehold', () => {
  it('creates the household and makes the caller its owner', async () => {
    const { deps } = harness();
    const user = await makeUser(harness().db, { name: 'Ada' });

    const result = await createHousehold(deps, {
      userId: user.id,
      name: 'Casa Verde',
      timezone: 'Europe/Madrid',
      catalogKeys: [],
    });

    expect(result.household.name).toBe('Casa Verde');
    expect(result.household.timezone).toBe('Europe/Madrid');
    expect(result.household.inviteCode).toMatch(/^[A-Z2-9]{8}$/);
    expect(result.member.role).toBe('owner');
    expect(result.member.userId).toBe(user.id);
  });

  it('seeds the picked catalog chores with their own unguessable QR token', async () => {
    const { deps, db } = harness();
    const user = await makeUser(db);

    const result = await createHousehold(deps, {
      userId: user.id,
      name: 'Casa Verde',
      timezone: 'Europe/Madrid',
      catalogKeys: ['wash-dishes', 'take-out-trash'],
    });

    const chores = await db
      .select()
      .from(chore)
      .where(eq(chore.householdId, result.household.id))
      .orderBy(chore.sortOrder);

    expect(chores.map((row) => row.catalogKey)).toEqual(['wash-dishes', 'take-out-trash']);
    expect(chores[0]?.name).toBe(catalogNameKey('wash-dishes'));
    expect(chores[0]?.points).toBe(10);
    expect(chores[0]?.assignment).toEqual({ mode: 'anyone' });
    expect(chores.every((row) => isQrToken(row.qrToken))).toBe(true);
    expect(new Set(chores.map((row) => row.qrToken)).size).toBe(2);
    expect(result.choresCreated).toBe(2);
  });

  it('ignores catalog keys it does not know instead of failing onboarding', async () => {
    const { deps } = harness();
    const user = await makeUser(harness().db);

    const result = await createHousehold(deps, {
      userId: user.id,
      name: 'Casa Verde',
      timezone: 'Europe/Madrid',
      catalogKeys: ['wash-dishes', 'polish-the-dragon'],
    });

    expect(result.choresCreated).toBe(1);
  });

  it('draws another invite code when the first one is already taken', async () => {
    const { deps, db } = harness();
    const first = await makeUser(db);
    const second = await makeUser(db);

    harness().setInviteCodes(['ABC23456']);
    const taken = await createHousehold(deps, {
      userId: first.id,
      name: 'First',
      timezone: 'UTC',
      catalogKeys: [],
    });

    harness().setInviteCodes(['ABC23456', 'XYZ78923']);
    const retried = await createHousehold(deps, {
      userId: second.id,
      name: 'Second',
      timezone: 'UTC',
      catalogKeys: [],
    });

    expect(taken.household.inviteCode).toBe('ABC23456');
    expect(retried.household.inviteCode).toBe('XYZ78923');
  });

  it('rolls back the household when seeding fails', async () => {
    const { deps, db } = harness();
    const user = await makeUser(db);
    const broken = {
      ...deps,
      transaction: <T>(body: (repos: typeof deps.repos) => Promise<T>) =>
        deps.transaction((repos) =>
          body({
            ...repos,
            chores: {
              ...repos.chores,
              seedFromCatalog: () => Promise.reject(new Error('disk on fire')),
            },
          }),
        ),
    };

    await expect(
      createHousehold(broken, {
        userId: user.id,
        name: 'Casa Verde',
        timezone: 'UTC',
        catalogKeys: ['wash-dishes'],
      }),
    ).rejects.toThrow('disk on fire');

    expect(await deps.repos.households.listForUser(user.id)).toEqual([]);
  });
});
