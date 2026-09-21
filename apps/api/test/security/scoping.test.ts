import type { ChoreInput } from '@hofy/domain';
import { describe, expect, it } from 'vitest';
import { seedHousehold } from '../households/fixtures.js';
import { callerFor, expectTrpcFailure } from '../support/caller.js';
import { makeUser } from '../support/factories.js';
import { type Harness, useHarness } from '../support/harness.js';

const harness = useHarness();

const DISHES = {
  name: 'Wash the dishes',
  iconKey: 'dishes',
  area: 'kitchen',
  points: 10,
  recurrence: { kind: 'interval', everyDays: 1 },
  assignment: { mode: 'anyone' },
  reminderTime: null,
} satisfies ChoreInput;

/** Everything one household owns that another household could name by id. */
interface Owned {
  readonly householdId: string;
  readonly choreId: string;
  readonly taskId: string;
  readonly logId: string;
  readonly qrToken: string;
}

async function seedOwnedHousehold(current: Harness, name: string): Promise<Owned> {
  const { household, owner } = await seedHousehold(current, { name });
  const caller = callerFor(current.deps, owner.user.id);
  const chore = await caller.chores.create({ householdId: household.id, ...DISHES });
  const logged = await caller.tracking.log({ choreId: chore.chore.id, source: 'app' });

  return {
    householdId: household.id,
    choreId: chore.chore.id,
    taskId: logged.nextTask?.id ?? '',
    logId: logged.log.id,
    qrToken: chore.chore.qrToken,
  };
}

/**
 * Procedures that take a `householdId`: the caller claims a household, so being
 * told they are not in it gives nothing away.
 */
async function expectRefusedByHousehold(
  caller: ReturnType<typeof callerFor>,
  target: Owned,
): Promise<void> {
  await expectTrpcFailure(
    caller.chores.update({ householdId: target.householdId, choreId: target.choreId, ...DISHES }),
    'FORBIDDEN',
    'not_a_member',
  );
  await expectTrpcFailure(
    caller.chores.archive({ householdId: target.householdId, choreId: target.choreId }),
    'FORBIDDEN',
    'not_a_member',
  );
  await expectTrpcFailure(
    caller.chores.setFavorite({
      householdId: target.householdId,
      choreId: target.choreId,
      isFavorite: true,
    }),
    'FORBIDDEN',
    'not_a_member',
  );
  await expectTrpcFailure(
    caller.points.balances({ householdId: target.householdId }),
    'FORBIDDEN',
    'not_a_member',
  );
  await expectTrpcFailure(
    caller.points.ledger({ householdId: target.householdId }),
    'FORBIDDEN',
    'not_a_member',
  );
}

/**
 * Procedures reached by a bare id or token: the answer must be the same one an
 * id that does not exist gets, or the id itself becomes an oracle (spec §9).
 */
async function expectRefusedById(
  caller: ReturnType<typeof callerFor>,
  target: Owned,
): Promise<void> {
  await expectTrpcFailure(
    caller.tracking.log({ choreId: target.choreId, source: 'app' }),
    'NOT_FOUND',
    'chore_not_found',
  );
  await expectTrpcFailure(
    caller.tracking.logByQr({ token: target.qrToken, source: 'qr' }),
    'NOT_FOUND',
    'chore_not_found',
  );
  await expectTrpcFailure(
    caller.tracking.undo({ logId: target.logId }),
    'NOT_FOUND',
    'log_not_found',
  );
  await expectTrpcFailure(
    caller.tasks.pass({ taskId: target.taskId }),
    'NOT_FOUND',
    'task_not_found',
  );
}

/**
 * Chore ids, task ids and log ids all name their own household, so the
 * procedures that take one must prove membership themselves (spec §9).
 */
describe('household scoping', () => {
  it('keeps an outsider away from every household-scoped procedure', async () => {
    const { deps, db } = harness();
    const { household, owner } = await seedHousehold(harness());
    const stranger = await makeUser(db);
    const owned = callerFor(deps, owner.user.id);
    await owned.chores.create({ householdId: household.id, ...DISHES });
    const outsider = callerFor(deps, stranger.id);

    await expectTrpcFailure(
      outsider.chores.list({ householdId: household.id }),
      'FORBIDDEN',
      'not_a_member',
    );
    await expectTrpcFailure(
      outsider.tasks.list({ householdId: household.id }),
      'FORBIDDEN',
      'not_a_member',
    );
    await expectTrpcFailure(
      outsider.points.balances({ householdId: household.id }),
      'FORBIDDEN',
      'not_a_member',
    );
    await expectTrpcFailure(
      outsider.points.ledger({ householdId: household.id }),
      'FORBIDDEN',
      'not_a_member',
    );
  });

  it('refuses a member of one household every id belonging to another', async () => {
    const { deps } = harness();
    const theirs = await seedOwnedHousehold(harness(), 'Casa Azul');
    const { household, owner } = await seedHousehold(harness(), { name: 'Casa Verde' });
    const mine = callerFor(deps, owner.user.id);
    // The caller is a full member of their own household, and nothing else.
    await mine.chores.create({ householdId: household.id, ...DISHES });

    await expectRefusedByHousehold(mine, theirs);
    await expectRefusedById(mine, theirs);
  });

  it('refuses a member of one household another household’s ids under their own name', async () => {
    const { deps } = harness();
    const theirs = await seedOwnedHousehold(harness(), 'Casa Azul');
    const { household, owner } = await seedHousehold(harness(), { name: 'Casa Verde' });
    const mine = callerFor(deps, owner.user.id);

    // Their own household id, somebody else's chore id: still not theirs to touch.
    await expectTrpcFailure(
      mine.chores.update({ householdId: household.id, choreId: theirs.choreId, ...DISHES }),
      'NOT_FOUND',
      'chore_not_found',
    );
    await expectTrpcFailure(
      mine.chores.archive({ householdId: household.id, choreId: theirs.choreId }),
      'NOT_FOUND',
      'chore_not_found',
    );
    await expectTrpcFailure(
      mine.chores.setFavorite({
        householdId: household.id,
        choreId: theirs.choreId,
        isFavorite: true,
      }),
      'NOT_FOUND',
      'chore_not_found',
    );
  });

  it('refuses a member who left everything they could still name', async () => {
    const { deps } = harness();
    const { household, owner, members } = await seedHousehold(harness(), { extraMembers: 1 });
    const nomad = members[0];
    if (nomad === undefined) throw new Error('expected another member');
    const nomadCaller = callerFor(deps, nomad.user.id);
    const chore = await callerFor(deps, owner.user.id).chores.create({
      householdId: household.id,
      ...DISHES,
    });
    const logged = await nomadCaller.tracking.log({ choreId: chore.chore.id, source: 'app' });
    const owned: Owned = {
      householdId: household.id,
      choreId: chore.chore.id,
      taskId: logged.nextTask?.id ?? '',
      logId: logged.log.id,
      qrToken: chore.chore.qrToken,
    };

    await nomadCaller.households.leave({ householdId: household.id });

    await expectRefusedByHousehold(nomadCaller, owned);
    await expectRefusedById(nomadCaller, owned);
  });

  it('answers the same for an id that exists elsewhere and one that exists nowhere', async () => {
    const { deps } = harness();
    const theirs = await seedOwnedHousehold(harness(), 'Casa Azul');
    const { owner } = await seedHousehold(harness(), { name: 'Casa Verde' });
    const mine = callerFor(deps, owner.user.id);

    const real = await mine.tracking
      .log({ choreId: theirs.choreId, source: 'app' })
      .catch((error: { code?: string; message?: string }) => error);
    const imaginary = await mine.tracking
      .log({ choreId: 'chore-nobody-created', source: 'app' })
      .catch((error: { code?: string; message?: string }) => error);

    expect(real).toMatchObject({ code: 'NOT_FOUND', message: 'chore_not_found' });
    expect(imaginary).toMatchObject({ code: 'NOT_FOUND', message: 'chore_not_found' });
  });

  it('keeps each member’s ledger to themselves', async () => {
    const { deps } = harness();
    const { household, owner, members } = await seedHousehold(harness(), { extraMembers: 1 });
    const other = members[0];
    if (other === undefined) throw new Error('expected another member');
    const ownerCaller = callerFor(deps, owner.user.id);
    const chore = await ownerCaller.chores.create({ householdId: household.id, ...DISHES });
    await ownerCaller.tracking.log({ choreId: chore.chore.id, source: 'app' });

    const theirs = await callerFor(deps, other.user.id).points.ledger({
      householdId: household.id,
    });

    expect(theirs.entries).toEqual([]);
  });
});
