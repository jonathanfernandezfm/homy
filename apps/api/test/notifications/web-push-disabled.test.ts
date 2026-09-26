import type { ChoreInput } from '@homy/domain';
import { describe, expect, it } from 'vitest';
import { seedHousehold } from '../households/fixtures.js';
import { callerFor, expectTrpcFailure } from '../support/caller.js';
import { useHarness } from '../support/harness.js';

// The default: a deployment that never set the VAPID keys.
const harness = useHarness();

const ENDPOINT = 'https://web.push.apple.com/QGuQyavXutnMQtb2JYaYGu';
const KEYS = {
  p256dh: 'BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM',
  auth: 'tBHItJI5svbpez7KI4CCXg',
};

describe('Web Push without VAPID keys', () => {
  it('tells the web app there is nothing to subscribe to', async () => {
    const { deps } = harness();
    const { owner } = await seedHousehold(harness());

    await expect(callerFor(deps, owner.user.id).me.webPushConfig()).resolves.toEqual({
      publicKey: null,
    });
  });

  it('refuses a subscription it could never deliver to', async () => {
    const { deps } = harness();
    const { owner } = await seedHousehold(harness());

    await expectTrpcFailure(
      callerFor(deps, owner.user.id).me.registerWebPush({ endpoint: ENDPOINT, keys: KEYS }),
      'PRECONDITION_FAILED',
      'web_push_disabled',
    );
    expect(await deps.repos.webPushSubscriptions.listForUsers([owner.user.id])).toEqual([]);
  });

  it('still lets a browser unsubscribe, so signing out never fails', async () => {
    const { deps, clock } = harness();
    const { owner } = await seedHousehold(harness());
    // Left over from before the operator removed the keys.
    await deps.repos.webPushSubscriptions.register({
      id: deps.ids.next(),
      userId: owner.user.id,
      endpoint: ENDPOINT,
      ...KEYS,
      now: clock.now(),
    });

    await callerFor(deps, owner.user.id).me.unregisterWebPush({ endpoint: ENDPOINT });

    expect(await deps.repos.webPushSubscriptions.listForUsers([owner.user.id])).toEqual([]);
  });

  it('delivers to phones exactly as before, whatever browsers are left over', async () => {
    const { deps, clock, push } = harness();
    const { household, owner, members } = await seedHousehold(harness(), { extraMembers: 1 });
    const member = members[0];
    if (member === undefined) throw new Error('expected a member');
    await callerFor(deps, member.user.id).me.registerPushToken({
      token: 'device-member',
      platform: 'android',
    });
    await deps.repos.webPushSubscriptions.register({
      id: deps.ids.next(),
      userId: member.user.id,
      endpoint: ENDPOINT,
      ...KEYS,
      now: clock.now(),
    });
    const caller = callerFor(deps, owner.user.id);
    const chore = await caller.chores.create({
      householdId: household.id,
      name: 'Wash the dishes',
      iconKey: 'dishes',
      area: 'kitchen',
      points: 10,
      recurrence: null,
      assignment: { mode: 'anyone' },
      reminderTime: null,
    } satisfies ChoreInput & { householdId: string });

    await caller.tracking.log({ choreId: chore.chore.id, source: 'app' });

    expect(deps.webPush).toBeNull();
    expect(push.ofKind('activity').map((message) => message.token)).toEqual(['device-member']);
  });
});
