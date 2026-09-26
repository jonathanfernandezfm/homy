import { describe, expect, it } from 'vitest';
import type { WebPushMessage } from '../../src/notifications/application/ports.js';
import {
  createWebPushSender,
  type WebPushClient,
  type WebPushRequestOptions,
  webPushDeliveryNotice,
} from '../../src/notifications/infra/web-push-sender.js';

const VAPID = {
  publicKey:
    'BEUjdB5rqWE4nyvU9BR4qzzfGHd74puc5Bp8kouUSV66ueS30FLOXX7lLXIyPiCX2xqIPq1Iv5NHJh1gmcCRV7M',
  privateKey: 'zQW2MGUPuNxyvP1m9BlkRNemXX4wA51J1w16qYyLxGU',
  subject: 'mailto:ops@homy.example.com',
};

const KEYS = {
  p256dh: 'BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM',
  auth: 'tBHItJI5svbpez7KI4CCXg',
};

function messageFor(name: string): WebPushMessage {
  return {
    subscription: { endpoint: `https://web.push.apple.com/${name}`, keys: KEYS },
    title: 'Done: Wash the dishes',
    body: 'Ana took care of it — +10 points.',
    data: { kind: 'activity', householdId: 'household-1', choreId: 'chore-1', logId: 'log-1' },
  };
}

interface SentRequest {
  readonly endpoint: string;
  readonly payload: string;
  readonly options: WebPushRequestOptions;
}

/** A push service that answers each endpoint by name: `status-410` fails with a 410. */
function fakeClient() {
  const sent: SentRequest[] = [];
  let inFlight = 0;
  let maxInFlight = 0;
  const client: WebPushClient = {
    sendNotification: async (subscription, payload, options) => {
      inFlight += 1;
      maxInFlight = Math.max(maxInFlight, inFlight);
      try {
        await new Promise((resolve) => setTimeout(resolve, 1));
        sent.push({ endpoint: subscription.endpoint, payload, options });
        const status = /status-(\w+)/.exec(subscription.endpoint)?.[1];
        if (status === 'network') throw new Error('socket hang up');
        if (status !== undefined) {
          throw Object.assign(new Error(`answered ${status}`), { statusCode: Number(status) });
        }
        return { statusCode: 201 };
      } finally {
        inFlight -= 1;
      }
    },
  };
  return { client, sent, maxInFlight: () => maxInFlight };
}

describe('WebPushSender', () => {
  it('sends every message, signed and encrypted by the library, as a small JSON payload', async () => {
    const { client, sent } = fakeClient();
    const sender = createWebPushSender({ vapid: VAPID, client });

    await sender.send([messageFor('a')]);

    expect(sent).toHaveLength(1);
    expect(JSON.parse(sent[0]?.payload ?? '')).toEqual({
      title: 'Done: Wash the dishes',
      body: 'Ana took care of it — +10 points.',
      data: { kind: 'activity', householdId: 'household-1', choreId: 'chore-1', logId: 'log-1' },
    });
    expect(sent[0]?.options).toMatchObject({
      vapidDetails: VAPID,
      TTL: 12 * 60 * 60,
      urgency: 'normal',
    });
    expect(sent[0]?.options.timeout).toBeGreaterThan(0);
  });

  it('exposes the key browsers must subscribe with', () => {
    expect(createWebPushSender({ vapid: VAPID, client: fakeClient().client }).publicKey).toBe(
      VAPID.publicKey,
    );
  });

  it.each([404, 410])('forgets a subscription the service answers %i for', async (status) => {
    const { client } = fakeClient();
    const gone: string[] = [];
    const sender = createWebPushSender({
      vapid: VAPID,
      client,
      onGone: async (endpoint) => {
        gone.push(endpoint);
      },
      log: () => {},
    });

    await sender.send([messageFor('a'), messageFor(`status-${status}`)]);

    expect(gone).toEqual([`https://web.push.apple.com/status-${status}`]);
  });

  it.each(['status-500', 'status-429', 'status-network'])(
    'keeps a subscription after %s, which may pass',
    async (name) => {
      const { client } = fakeClient();
      const gone: string[] = [];
      const logged: string[] = [];
      const sender = createWebPushSender({
        vapid: VAPID,
        client,
        onGone: async (endpoint) => {
          gone.push(endpoint);
        },
        log: (line) => logged.push(line),
      });

      await sender.send([messageFor(name)]);

      expect(gone).toEqual([]);
      expect(logged).toHaveLength(1);
    },
  );

  it('keeps sending to everybody else when one browser fails', async () => {
    const { client, sent } = fakeClient();
    const sender = createWebPushSender({ vapid: VAPID, client, log: () => {} });

    await expect(
      sender.send([messageFor('a'), messageFor('status-500'), messageFor('b')]),
    ).resolves.toBeUndefined();

    expect(sent.map((request) => request.endpoint)).toHaveLength(3);
  });

  it('never lets a failure to forget a subscription escape', async () => {
    const { client } = fakeClient();
    const logged: string[] = [];
    const sender = createWebPushSender({
      vapid: VAPID,
      client,
      onGone: async () => {
        throw new Error('database down');
      },
      log: (line) => logged.push(line),
    });

    await expect(sender.send([messageFor('status-410')])).resolves.toBeUndefined();
    expect(logged).toHaveLength(1);
  });

  it('sends a few at a time, never all at once', async () => {
    const { client, sent, maxInFlight } = fakeClient();
    const sender = createWebPushSender({ vapid: VAPID, client, concurrency: 2 });

    await sender.send(['a', 'b', 'c', 'd', 'e'].map(messageFor));

    expect(sent).toHaveLength(5);
    expect(maxInFlight()).toBe(2);
  });
});

describe('webPushDeliveryNotice', () => {
  it('says Web Push is off when no VAPID keys are set', () => {
    const notice = webPushDeliveryNotice(null);

    expect(notice).toMatch(/^Web push: off\b/);
    expect(notice).toContain('VAPID_PUBLIC_KEY');
  });

  it('says it is on, and never prints the keys', () => {
    const notice = webPushDeliveryNotice(VAPID);

    expect(notice).toMatch(/^Web push: vapid\b/);
    expect(notice).not.toContain(VAPID.privateKey);
    expect(notice).not.toContain(VAPID.publicKey);
  });
});
