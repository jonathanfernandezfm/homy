import type { ChoreInput } from '@homy/domain';
import { describe, expect, it } from 'vitest';
import type { WebPushMessage } from '../../src/notifications/application/ports.js';
import type { WebPushSubscription } from '../../src/notifications/application/web-push-subscription.js';
import { createWebPushSender } from '../../src/notifications/infra/web-push-sender.js';
import { seedHousehold } from '../households/fixtures.js';
import { callerFor, expectTrpcFailure } from '../support/caller.js';
import { makeUser } from '../support/factories.js';
import { type Harness, useHarness } from '../support/harness.js';
import { type RecordingWebPushSender, TEST_VAPID_PUBLIC_KEY } from '../support/push.js';

const harness = useHarness({ webPush: true });

const MINUTE_MS = 60 * 1000;

const P256DH =
  'BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM';
const OTHER_P256DH =
  'BEUjdB5rqWE4nyvU9BR4qzzfGHd74puc5Bp8kouUSV66ueS30FLOXX7lLXIyPiCX2xqIPq1Iv5NHJh1gmcCRV7M';
const AUTH = 'tBHItJI5svbpez7KI4CCXg';
const ENDPOINT = 'https://web.push.apple.com/QGuQyavXutnMQtb2JYaYGu';

function browser(endpoint = ENDPOINT, keys = { p256dh: P256DH, auth: AUTH }): WebPushSubscription {
  return { endpoint, keys };
}

function webPushOf(current: Harness): RecordingWebPushSender {
  if (current.webPush === null) throw new Error('expected the harness to run with Web Push on');
  return current.webPush;
}

const DISHES = {
  name: 'Wash the dishes',
  iconKey: 'dishes',
  area: 'kitchen',
  points: 10,
  recurrence: null,
  assignment: { mode: 'anyone' },
  reminderTime: null,
} satisfies ChoreInput;

describe('me.webPushConfig', () => {
  it('hands the web app the key to subscribe with', async () => {
    const { deps } = harness();
    const user = await makeUser(harness().db);

    await expect(callerFor(deps, user.id).me.webPushConfig()).resolves.toEqual({
      publicKey: TEST_VAPID_PUBLIC_KEY,
    });
  });

  it('asks for a session like the rest of `me`', async () => {
    await expectTrpcFailure(
      callerFor(harness().deps, null).me.webPushConfig(),
      'UNAUTHORIZED',
      'not_authenticated',
    );
  });
});

describe('me.registerWebPush', () => {
  it('stores the browser against the caller', async () => {
    const { deps } = harness();
    const { owner } = await seedHousehold(harness());

    await callerFor(deps, owner.user.id).me.registerWebPush(browser());

    const stored = await deps.repos.webPushSubscriptions.listForUsers([owner.user.id]);
    expect(stored).toMatchObject([
      { endpoint: ENDPOINT, p256dh: P256DH, auth: AUTH, userId: owner.user.id },
    ]);
  });

  it('moves the browser to whoever subscribed it last', async () => {
    const { deps } = harness();
    const { owner, members } = await seedHousehold(harness(), { extraMembers: 1 });
    const other = members[0];
    if (other === undefined) throw new Error('expected another member');
    await callerFor(deps, owner.user.id).me.registerWebPush(browser());

    // The same home-screen app, signed into by somebody else.
    await callerFor(deps, other.user.id).me.registerWebPush(browser());

    expect(await deps.repos.webPushSubscriptions.listForUsers([owner.user.id])).toEqual([]);
    expect(await deps.repos.webPushSubscriptions.listForUsers([other.user.id])).toMatchObject([
      { endpoint: ENDPOINT, userId: other.user.id },
    ]);
  });

  it('refreshes lastSeenAt and the keys when the same browser checks in again', async () => {
    const { deps, clock } = harness();
    const { owner } = await seedHousehold(harness());
    const caller = callerFor(deps, owner.user.id);
    await caller.me.registerWebPush(browser());
    const [first] = await deps.repos.webPushSubscriptions.listForUsers([owner.user.id]);
    clock.advance(MINUTE_MS);

    await caller.me.registerWebPush(browser(ENDPOINT, { p256dh: OTHER_P256DH, auth: AUTH }));

    const stored = await deps.repos.webPushSubscriptions.listForUsers([owner.user.id]);
    expect(stored).toHaveLength(1);
    expect(stored[0]?.p256dh).toBe(OTHER_P256DH);
    expect(stored[0]?.lastSeenAt.getTime()).toBe((first?.lastSeenAt.getTime() ?? 0) + MINUTE_MS);
    expect(stored[0]?.createdAt).toEqual(first?.createdAt);
  });

  it.each([
    ['a host that is not a push service', browser('https://push.example.com/abc')],
    ['an address inside the network', browser('https://169.254.169.254/latest/meta-data')],
    ['plain http', browser('http://web.push.apple.com/abc')],
    ['a key of the wrong size', browser(ENDPOINT, { p256dh: P256DH.slice(0, 80), auth: AUTH })],
    ['an auth secret of the wrong size', browser(ENDPOINT, { p256dh: P256DH, auth: 'AAAA' })],
  ])('refuses %s and stores nothing', async (_label, subscription) => {
    const { deps } = harness();
    const { owner } = await seedHousehold(harness());

    await expectTrpcFailure(
      callerFor(deps, owner.user.id).me.registerWebPush(subscription),
      'BAD_REQUEST',
      'invalid_push_subscription',
    );
    expect(await deps.repos.webPushSubscriptions.listForUsers([owner.user.id])).toEqual([]);
  });
});

describe('me.unregisterWebPush', () => {
  it('forgets the caller’s browser', async () => {
    const { deps } = harness();
    const { owner } = await seedHousehold(harness());
    const caller = callerFor(deps, owner.user.id);
    await caller.me.registerWebPush(browser());

    await caller.me.unregisterWebPush({ endpoint: ENDPOINT });

    expect(await deps.repos.webPushSubscriptions.listForUsers([owner.user.id])).toEqual([]);
  });

  it('leaves a browser subscribed by somebody else alone', async () => {
    const { deps, db } = harness();
    const { owner } = await seedHousehold(harness());
    const stranger = await makeUser(db);
    await callerFor(deps, owner.user.id).me.registerWebPush(browser());

    await callerFor(deps, stranger.id).me.unregisterWebPush({ endpoint: ENDPOINT });

    expect(await deps.repos.webPushSubscriptions.listForUsers([owner.user.id])).toHaveLength(1);
  });

  it('says nothing about a browser nobody subscribed', async () => {
    const { deps } = harness();
    const { owner } = await seedHousehold(harness());

    await expect(
      callerFor(deps, owner.user.id).me.unregisterWebPush({ endpoint: ENDPOINT }),
    ).resolves.toBeUndefined();
  });
});

describe('notifications reaching browsers', () => {
  /** A household where one member has both a phone and a home-screen web app. */
  async function seedMixedDevices() {
    const { deps } = harness();
    const seeded = await seedHousehold(harness(), { extraMembers: 1 });
    const member = seeded.members[0];
    if (member === undefined) throw new Error('expected a member');
    const memberCaller = callerFor(deps, member.user.id);
    await memberCaller.me.registerPushToken({ token: 'device-member', platform: 'android' });
    await memberCaller.me.registerWebPush(browser());
    // The owner's own browser, which their own chore must never ring.
    await callerFor(deps, seeded.owner.user.id).me.registerWebPush(
      browser('https://fcm.googleapis.com/fcm/send/owner'),
    );
    return { ...seeded, member };
  }

  async function logDishes(ownerId: string, householdId: string) {
    const caller = callerFor(harness().deps, ownerId);
    const chore = await caller.chores.create({ householdId, ...DISHES });
    await caller.tracking.log({ choreId: chore.chore.id, source: 'app' });
  }

  it('sends the same notification to the phone and to the browser', async () => {
    const { push } = harness();
    const webPush = webPushOf(harness());
    const { household, owner } = await seedMixedDevices();

    await logDishes(owner.user.id, household.id);

    const [phone] = push.ofKind('activity');
    expect(webPush.sent).toEqual<WebPushMessage[]>([
      {
        subscription: browser(),
        title: phone?.title ?? '',
        body: phone?.body ?? '',
        data: phone?.data ?? { kind: 'activity', householdId: household.id },
      },
    ]);
    expect(phone?.title).toContain('Wash the dishes');
  });

  it('still reaches the phone when every browser push fails', async () => {
    const { push } = harness();
    const webPush = webPushOf(harness());
    const { household, owner } = await seedMixedDevices();
    webPush.failWith(new Error('push service down'));

    await logDishes(owner.user.id, household.id);

    expect(push.ofKind('activity').map((message) => message.token)).toEqual(['device-member']);
  });

  it('still reaches the browser when Expo is down', async () => {
    const { push } = harness();
    const webPush = webPushOf(harness());
    const { household, owner } = await seedMixedDevices();
    push.failWith(new Error('expo down'));

    await logDishes(owner.user.id, household.id);

    expect(webPush.sent.map((message) => message.subscription.endpoint)).toEqual([ENDPOINT]);
  });
});

describe('a browser the push service has retired', () => {
  async function sendWith(statusCode: number) {
    const { deps } = harness();
    const { owner } = await seedHousehold(harness());
    await callerFor(deps, owner.user.id).me.registerWebPush(browser());
    // The sender the server builds, wired to the real repository.
    const sender = createWebPushSender({
      vapid: {
        publicKey: TEST_VAPID_PUBLIC_KEY,
        privateKey: 'zQW2MGUPuNxyvP1m9BlkRNemXX4wA51J1w16qYyLxGU',
        subject: 'mailto:ops@homy.example.com',
      },
      client: {
        sendNotification: async () => {
          throw Object.assign(new Error(`push service answered ${statusCode}`), { statusCode });
        },
      },
      onGone: (endpoint) => deps.repos.webPushSubscriptions.deleteByEndpoint(endpoint),
      log: () => {},
    });

    await sender.send([
      {
        subscription: browser(),
        title: 'Done: Wash the dishes',
        body: 'Ana took care of it.',
        data: { kind: 'activity', householdId: 'household-1' },
      },
    ]);
    return deps.repos.webPushSubscriptions.listForUsers([owner.user.id]);
  }

  it.each([404, 410])('is forgotten for good after a %i', async (statusCode) => {
    expect(await sendWith(statusCode)).toEqual([]);
  });

  it('is kept after a failure that may pass', async () => {
    expect(await sendWith(500)).toHaveLength(1);
  });
});
