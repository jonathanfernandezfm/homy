import type { ExpoPushMessage, ExpoPushTicket } from 'expo-server-sdk';
import { describe, expect, it, vi } from 'vitest';
import type { PushMessage } from '../../src/notifications/application/ports.js';
import { createConsolePushSender } from '../../src/notifications/infra/console-push-sender.js';
import {
  createExpoPushSender,
  type ExpoPushClient,
} from '../../src/notifications/infra/expo-push-sender.js';
import { pushDeliveryNotice } from '../../src/notifications/infra/push-sender.js';

const CHUNK_SIZE = 2;

function messageFor(token: string): PushMessage {
  return {
    token,
    title: 'Done: Wash the dishes',
    body: 'Ana took care of it — +10 points.',
    data: { kind: 'activity', householdId: 'household-1', choreId: 'chore-1', logId: 'log-1' },
  };
}

/** An Expo client that chunks in pairs and answers with scripted tickets. */
function fakeClient(tickets: readonly ExpoPushTicket[]) {
  const sent: ExpoPushMessage[][] = [];
  const client: ExpoPushClient = {
    chunkPushNotifications: (messages) => {
      const chunks: ExpoPushMessage[][] = [];
      for (let index = 0; index < messages.length; index += CHUNK_SIZE) {
        chunks.push(messages.slice(index, index + CHUNK_SIZE));
      }
      return chunks;
    },
    sendPushNotificationsAsync: async (messages) => {
      sent.push(messages);
      const offset = sent.slice(0, -1).reduce((total, chunk) => total + chunk.length, 0);
      return messages.map(
        (_message, index) => tickets[offset + index] ?? { status: 'ok', id: `receipt-${index}` },
      );
    },
  };
  return { client, sent };
}

describe('ExpoPushSender', () => {
  it('sends every message, in chunks the service accepts', async () => {
    const { client, sent } = fakeClient([]);
    const sender = createExpoPushSender({ client });

    await sender.send(['a', 'b', 'c'].map(messageFor));

    expect(sent.map((chunk) => chunk.length)).toEqual([2, 1]);
    expect(sent.flat().map((message) => message.to)).toEqual(['a', 'b', 'c']);
    expect(sent[0]?.[0]).toMatchObject({
      title: 'Done: Wash the dishes',
      body: 'Ana took care of it — +10 points.',
      data: { kind: 'activity', householdId: 'household-1' },
    });
  });

  it('forgets a token the service says is not a device any more', async () => {
    const { client } = fakeClient([
      { status: 'ok', id: 'receipt-1' },
      {
        status: 'error',
        message: 'not registered',
        details: { error: 'DeviceNotRegistered', expoPushToken: 'b' },
      },
    ]);
    const forgotten: string[] = [];
    const sender = createExpoPushSender({
      client,
      onDeviceNotRegistered: async (token) => {
        forgotten.push(token);
      },
    });

    await sender.send(['a', 'b'].map(messageFor));

    expect(forgotten).toEqual(['b']);
  });

  it('falls back to the message’s own token when the ticket does not name one', async () => {
    const { client } = fakeClient([
      { status: 'error', message: 'not registered', details: { error: 'DeviceNotRegistered' } },
    ]);
    const forgotten: string[] = [];
    const sender = createExpoPushSender({
      client,
      onDeviceNotRegistered: async (token) => {
        forgotten.push(token);
      },
    });

    await sender.send([messageFor('only-one')]);

    expect(forgotten).toEqual(['only-one']);
  });

  it('keeps a token whose delivery failed for any other reason', async () => {
    const { client } = fakeClient([
      { status: 'error', message: 'too big', details: { error: 'MessageTooBig' } },
    ]);
    const forgotten: string[] = [];
    const sender = createExpoPushSender({
      client,
      onDeviceNotRegistered: async (token) => {
        forgotten.push(token);
      },
    });

    await sender.send([messageFor('a')]);

    expect(forgotten).toEqual([]);
  });

  it('does not call the service at all when there is nothing to send', async () => {
    const { client, sent } = fakeClient([]);

    await createExpoPushSender({ client }).send([]);

    expect(sent).toEqual([]);
  });

  it('carries on with the remaining chunks when one chunk fails', async () => {
    const { client, sent } = fakeClient([]);
    const failing: ExpoPushClient = {
      chunkPushNotifications: client.chunkPushNotifications,
      sendPushNotificationsAsync: async (messages) => {
        if (sent.length === 0) {
          sent.push(messages);
          throw new Error('Expo is having a moment');
        }
        return client.sendPushNotificationsAsync(messages);
      },
    };
    const logged = vi.fn();

    await createExpoPushSender({ client: failing, log: logged }).send(
      ['a', 'b', 'c'].map(messageFor),
    );

    expect(sent).toHaveLength(2);
    expect(logged).toHaveBeenCalled();
  });
});

describe('pushDeliveryNotice', () => {
  /**
   * The line the API prints once at boot. A self-hoster who never set
   * `EXPO_ACCESS_TOKEN` gets a perfectly healthy API that delivers no
   * notification anywhere — the one thing that must not be silent.
   */
  it('says delivery is off, and where the notifications go instead', () => {
    const notice = pushDeliveryNotice(null);

    expect(notice).toContain('console');
    expect(notice).toContain('EXPO_ACCESS_TOKEN');
    expect(notice).toContain('[push]');
    expect(notice).not.toContain('\n');
  });

  it('says delivery is on, and never repeats the token', () => {
    const notice = pushDeliveryNotice('secret-expo-token');

    expect(notice).toContain('expo');
    expect(notice).not.toContain('secret-expo-token');
    expect(notice).not.toContain('\n');
  });
});

describe('ConsolePushSender', () => {
  it('writes one readable line per notification', async () => {
    const lines: string[] = [];

    await createConsolePushSender((line) => lines.push(line)).send([messageFor('a')]);

    expect(lines).toHaveLength(1);
    expect(lines[0]).toContain('activity');
    expect(lines[0]).toContain('Done: Wash the dishes');
  });
});
