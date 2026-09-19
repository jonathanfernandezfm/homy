import { describe, expect, it } from 'vitest';
import { createExpoPushSender } from '../../src/notifications/infra/expo-push-sender.js';
import { createPushSender } from '../../src/notifications/infra/push-sender.js';
import { seedHousehold } from '../households/fixtures.js';
import { callerFor, expectTrpcFailure } from '../support/caller.js';
import { makeUser } from '../support/factories.js';
import { useHarness } from '../support/harness.js';

const harness = useHarness();

const MINUTE_MS = 60 * 1000;
const DEVICE = 'ExponentPushToken[aaaaaaaaaaaaaaaaaaaaaa]';

describe('me.registerPushToken', () => {
  it('stores the device against the caller', async () => {
    const { deps } = harness();
    const { owner } = await seedHousehold(harness());

    await callerFor(deps, owner.user.id).me.registerPushToken({
      token: DEVICE,
      platform: 'android',
    });

    const stored = await deps.repos.pushTokens.listForUsers([owner.user.id]);
    expect(stored).toMatchObject([{ token: DEVICE, platform: 'android', userId: owner.user.id }]);
  });

  it('moves the device to whoever registered it last', async () => {
    const { deps } = harness();
    const { owner, members } = await seedHousehold(harness(), { extraMembers: 1 });
    const other = members[0];
    if (other === undefined) throw new Error('expected another member');
    await callerFor(deps, owner.user.id).me.registerPushToken({ token: DEVICE, platform: 'ios' });

    // The same phone, handed over or signed into by somebody else.
    await callerFor(deps, other.user.id).me.registerPushToken({ token: DEVICE, platform: 'ios' });

    expect(await deps.repos.pushTokens.listForUsers([owner.user.id])).toEqual([]);
    expect(await deps.repos.pushTokens.listForUsers([other.user.id])).toMatchObject([
      { token: DEVICE, userId: other.user.id },
    ]);
  });

  it('refreshes lastSeenAt when the same device checks in again', async () => {
    const { deps, clock } = harness();
    const { owner } = await seedHousehold(harness());
    const caller = callerFor(deps, owner.user.id);
    await caller.me.registerPushToken({ token: DEVICE, platform: 'android' });
    const [first] = await deps.repos.pushTokens.listForUsers([owner.user.id]);
    clock.advance(MINUTE_MS);

    await caller.me.registerPushToken({ token: DEVICE, platform: 'android' });

    const stored = await deps.repos.pushTokens.listForUsers([owner.user.id]);
    expect(stored).toHaveLength(1);
    expect(stored[0]?.lastSeenAt.getTime()).toBe((first?.lastSeenAt.getTime() ?? 0) + MINUTE_MS);
    expect(stored[0]?.createdAt).toEqual(first?.createdAt);
  });
});

describe('me.unregisterPushToken', () => {
  it('forgets the caller’s device', async () => {
    const { deps } = harness();
    const { owner } = await seedHousehold(harness());
    const caller = callerFor(deps, owner.user.id);
    await caller.me.registerPushToken({ token: DEVICE, platform: 'web' });

    await caller.me.unregisterPushToken({ token: DEVICE });

    expect(await deps.repos.pushTokens.listForUsers([owner.user.id])).toEqual([]);
  });

  it('leaves a device registered to somebody else alone', async () => {
    const { deps, db } = harness();
    const { owner } = await seedHousehold(harness());
    const stranger = await makeUser(db);
    await callerFor(deps, owner.user.id).me.registerPushToken({ token: DEVICE, platform: 'ios' });

    await callerFor(deps, stranger.id).me.unregisterPushToken({ token: DEVICE });

    expect(await deps.repos.pushTokens.listForUsers([owner.user.id])).toHaveLength(1);
  });

  it('says nothing about a device nobody registered', async () => {
    const { deps } = harness();
    const { owner } = await seedHousehold(harness());

    await expect(
      callerFor(deps, owner.user.id).me.unregisterPushToken({ token: DEVICE }),
    ).resolves.toBeUndefined();
  });
});

describe('a device the push service has retired', () => {
  it('is forgotten for good, so nothing keeps pushing at it', async () => {
    const { deps } = harness();
    const { owner } = await seedHousehold(harness());
    await callerFor(deps, owner.user.id).me.registerPushToken({
      token: DEVICE,
      platform: 'android',
    });
    // The sender the server builds, wired to the real repository.
    const sender = createExpoPushSender({
      client: {
        chunkPushNotifications: (messages) => [messages],
        sendPushNotificationsAsync: async () => [
          {
            status: 'error',
            message: 'not registered',
            details: { error: 'DeviceNotRegistered', expoPushToken: DEVICE },
          },
        ],
      },
      onDeviceNotRegistered: (token) => deps.repos.pushTokens.deleteByToken(token),
    });

    await sender.send([
      {
        token: DEVICE,
        title: 'Done: Wash the dishes',
        body: 'Ana took care of it.',
        data: { kind: 'activity', householdId: 'household-1' },
      },
    ]);

    expect(await deps.repos.pushTokens.listForUsers([owner.user.id])).toEqual([]);
  });

  it('is only ever pushed to through the console when Expo is not configured', async () => {
    const lines: string[] = [];
    const sender = createPushSender({
      accessToken: null,
      onDeviceNotRegistered: async () => {
        throw new Error('the console sender never rejects a token');
      },
    });

    const original = console.info;
    console.info = (line: string) => lines.push(line);
    try {
      await sender.send([
        {
          token: DEVICE,
          title: 'Done: Wash the dishes',
          body: 'Ana took care of it.',
          data: { kind: 'activity', householdId: 'household-1' },
        },
      ]);
    } finally {
      console.info = original;
    }

    expect(lines).toHaveLength(1);
    expect(lines[0]).toContain(DEVICE);
  });
});

describe('notifications.getPrefs / setPrefs', () => {
  it('starts with every notification switched on', async () => {
    const { deps } = harness();
    const { household, owner } = await seedHousehold(harness());

    const prefs = await callerFor(deps, owner.user.id).notifications.getPrefs({
      householdId: household.id,
    });

    expect(prefs).toEqual({
      notifyActivity: true,
      notifyReminders: true,
      notifyFairness: true,
      notifyKudos: true,
    });
  });

  it('changes only the switches the caller named, on their own membership', async () => {
    const { deps } = harness();
    const { household, owner, members } = await seedHousehold(harness(), { extraMembers: 1 });
    const other = members[0];
    if (other === undefined) throw new Error('expected another member');

    const updated = await callerFor(deps, owner.user.id).notifications.setPrefs({
      householdId: household.id,
      notifyActivity: false,
      notifyKudos: false,
    });

    expect(updated).toEqual({
      notifyActivity: false,
      notifyReminders: true,
      notifyFairness: true,
      notifyKudos: false,
    });
    const untouched = await callerFor(deps, other.user.id).notifications.getPrefs({
      householdId: household.id,
    });
    expect(untouched.notifyActivity).toBe(true);
  });

  it('refuses a household the caller is not in', async () => {
    const { deps, db } = harness();
    const { household } = await seedHousehold(harness());
    const stranger = await makeUser(db);

    await expectTrpcFailure(
      callerFor(deps, stranger.id).notifications.getPrefs({ householdId: household.id }),
      'FORBIDDEN',
      'not_a_member',
    );
  });
});
