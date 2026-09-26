import type {
  PushMessage,
  PushSender,
  WebPushMessage,
  WebPushSender,
} from '../../src/notifications/application/ports.js';

export interface RecordingPushSender extends PushSender {
  /** Every notification that reached the sender, in the order it was handed over. */
  readonly sent: PushMessage[];
  /** The notifications of one kind, which is usually the only interesting slice. */
  ofKind(kind: PushMessage['data']['kind']): PushMessage[];
  /** Makes the next and every later `send` reject, the way a dead service would. */
  failWith(error: Error | null): void;
  clear(): void;
}

/** The `PushSender` a test can read back instead of a phone. */
export function createRecordingPushSender(): RecordingPushSender {
  const sent: PushMessage[] = [];
  let failure: Error | null = null;

  return {
    sent,
    send: async (messages) => {
      if (failure !== null) throw failure;
      sent.push(...messages);
    },
    ofKind: (kind) => sent.filter((message) => message.data.kind === kind),
    failWith: (error) => {
      failure = error;
    },
    clear: () => {
      sent.length = 0;
    },
  };
}

/** A VAPID public key for tests; any well-formed one does, nothing verifies it. */
export const TEST_VAPID_PUBLIC_KEY =
  'BEUjdB5rqWE4nyvU9BR4qzzfGHd74puc5Bp8kouUSV66ueS30FLOXX7lLXIyPiCX2xqIPq1Iv5NHJh1gmcCRV7M';

export interface RecordingWebPushSender extends WebPushSender {
  /** Every web notification that reached the sender, in the order it was handed over. */
  readonly sent: WebPushMessage[];
  /** Makes the next and every later `send` reject, the way a dead service would. */
  failWith(error: Error | null): void;
  clear(): void;
}

/** The `WebPushSender` a test can read back instead of a browser. */
export function createRecordingWebPushSender(
  publicKey: string = TEST_VAPID_PUBLIC_KEY,
): RecordingWebPushSender {
  const sent: WebPushMessage[] = [];
  let failure: Error | null = null;

  return {
    publicKey,
    sent,
    send: async (messages) => {
      if (failure !== null) throw failure;
      sent.push(...messages);
    },
    failWith: (error) => {
      failure = error;
    },
    clear: () => {
      sent.length = 0;
    },
  };
}
