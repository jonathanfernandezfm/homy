import type { ExpoPushMessage, ExpoPushTicket } from 'expo-server-sdk';
import { Expo } from 'expo-server-sdk';
import type { PushMessage, PushSender } from '../application/ports.js';

/**
 * The slice of the Expo client this sender uses. Narrowing it keeps the network
 * out of the tests: the real `Expo` satisfies it, and so does a fake.
 */
export interface ExpoPushClient {
  chunkPushNotifications(messages: ExpoPushMessage[]): ExpoPushMessage[][];
  sendPushNotificationsAsync(messages: ExpoPushMessage[]): Promise<ExpoPushTicket[]>;
}

export interface ExpoPushSenderOptions {
  /** Injected in tests; built from the access token otherwise. */
  readonly client?: ExpoPushClient;
  /** `EXPO_ACCESS_TOKEN`, when the deployment enables Expo's enhanced security. */
  readonly accessToken?: string | null;
  /**
   * A device that uninstalled the app, or whose token Expo retired. The token is
   * dead for good, so it is dropped rather than retried forever.
   */
  readonly onDeviceNotRegistered?: (token: string) => Promise<void>;
  readonly log?: (message: string, cause?: unknown) => void;
}

const DEVICE_NOT_REGISTERED = 'DeviceNotRegistered';

function toExpoMessage(message: PushMessage): ExpoPushMessage {
  return {
    to: message.token,
    title: message.title,
    body: message.body,
    data: { ...message.data },
    sound: 'default',
  };
}

/** The token a failed ticket is about; the ticket names it, the message always does. */
function tokenOf(ticket: ExpoPushTicket, message: ExpoPushMessage): string | null {
  if (ticket.status !== 'error') return null;
  if (ticket.details?.error !== DEVICE_NOT_REGISTERED) return null;
  if (typeof ticket.details.expoPushToken === 'string') return ticket.details.expoPushToken;
  return typeof message.to === 'string' ? message.to : null;
}

/**
 * Expo Push, the one third-party service Hofy depends on (spec §1).
 *
 * Chunked because the service caps a request; per chunk rather than all or
 * nothing because one rejected chunk must not silence the rest; and every
 * failure is logged and swallowed, because a chore was still logged even when
 * nobody's phone lit up (spec §5).
 */
export function createExpoPushSender(options: ExpoPushSenderOptions = {}): PushSender {
  const log = options.log ?? ((message: string, cause?: unknown) => console.error(message, cause));
  const client =
    options.client ??
    new Expo(options.accessToken == null ? {} : { accessToken: options.accessToken });

  return {
    send: async (messages: readonly PushMessage[]) => {
      if (messages.length === 0) return;
      const chunks = client.chunkPushNotifications(messages.map(toExpoMessage));

      for (const chunk of chunks) {
        let tickets: ExpoPushTicket[];
        try {
          tickets = await client.sendPushNotificationsAsync(chunk);
        } catch (cause) {
          log(`[push] Expo refused a chunk of ${chunk.length} notifications`, cause);
          continue;
        }

        for (const [index, ticket] of tickets.entries()) {
          const message = chunk[index];
          if (message === undefined) continue;
          const dead = tokenOf(ticket, message);
          if (dead === null) {
            if (ticket.status === 'error') log(`[push] Expo rejected a message: ${ticket.message}`);
            continue;
          }
          try {
            await options.onDeviceNotRegistered?.(dead);
          } catch (cause) {
            log('[push] could not forget a retired device token', cause);
          }
        }
      }
    },
  };
}
