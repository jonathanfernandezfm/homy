import type { ChoreInput } from '@hofy/domain';
import { describe, expect, it } from 'vitest';
import { seedHousehold } from '../households/fixtures.js';
import { callerFor, expectTrpcFailure } from '../support/caller.js';
import { makeUser } from '../support/factories.js';
import { useHarness } from '../support/harness.js';

const harness = useHarness();

const DISHES = {
  name: 'Wash the dishes',
  iconKey: 'dishes',
  area: 'kitchen',
  points: 10,
  recurrence: null,
  assignment: { mode: 'anyone' },
  reminderTime: null,
} satisfies ChoreInput;

async function seedLog() {
  const { deps } = harness();
  const seeded = await seedHousehold(harness(), { extraMembers: 1 });
  const other = seeded.members[0];
  if (other === undefined) throw new Error('expected another member');
  const caller = callerFor(deps, seeded.owner.user.id);
  const chore = await caller.chores.create({ householdId: seeded.household.id, ...DISHES });
  const logged = await caller.tracking.log({ choreId: chore.chore.id, source: 'app' });
  return { ...seeded, other, chore: chore.chore, log: logged.log, deps };
}

describe('activity.react', () => {
  it('records one reaction per member per log, replacing the previous emoji', async () => {
    const { deps, other, log } = await seedLog();
    const caller = callerFor(deps, other.user.id);

    await caller.activity.react({ logId: log.id, emoji: '💚' });
    const result = await caller.activity.react({ logId: log.id, emoji: '🙌' });

    expect(result.reactions).toEqual([{ emoji: '🙌', memberId: other.member.id }]);
  });

  it('removes the reaction when the emoji is null', async () => {
    const { deps, other, log } = await seedLog();
    const caller = callerFor(deps, other.user.id);
    await caller.activity.react({ logId: log.id, emoji: '✨' });

    const result = await caller.activity.react({ logId: log.id, emoji: null });

    expect(result.reactions).toEqual([]);
  });

  it('keeps every member’s own reaction side by side', async () => {
    const { deps, owner, other, log } = await seedLog();
    await callerFor(deps, other.user.id).activity.react({ logId: log.id, emoji: '🐈' });

    const result = await callerFor(deps, owner.user.id).activity.react({
      logId: log.id,
      emoji: '💚',
    });

    expect(result.reactions).toHaveLength(2);
    expect(result.reactions.map((entry) => entry.memberId).sort()).toEqual(
      [owner.member.id, other.member.id].sort(),
    );
  });

  it('refuses to react to a log that was undone', async () => {
    const { deps, owner, other, log } = await seedLog();
    await callerFor(deps, owner.user.id).tracking.undo({ logId: log.id });

    await expectTrpcFailure(
      callerFor(deps, other.user.id).activity.react({ logId: log.id, emoji: '💚' }),
      'BAD_REQUEST',
      'log_undone',
    );
  });

  it('answers a stranger exactly as it answers an id nobody issued', async () => {
    const { deps, log } = await seedLog();
    const stranger = await makeUser(harness().db);
    const caller = callerFor(deps, stranger.id);

    await expectTrpcFailure(
      caller.activity.react({ logId: log.id, emoji: '💚' }),
      'NOT_FOUND',
      'log_not_found',
    );
    await expectTrpcFailure(
      caller.activity.react({ logId: 'log-nobody-issued', emoji: '💚' }),
      'NOT_FOUND',
      'log_not_found',
    );
  });

  it('shuts a member who left out of the feed they used to react to', async () => {
    const { deps, household, other, log } = await seedLog();
    await callerFor(deps, other.user.id).households.leave({ householdId: household.id });

    await expectTrpcFailure(
      callerFor(deps, other.user.id).activity.react({ logId: log.id, emoji: '💚' }),
      'NOT_FOUND',
      'log_not_found',
    );
  });
});
