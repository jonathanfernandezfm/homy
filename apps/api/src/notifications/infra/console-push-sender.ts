import type { PushMessage, PushSender } from '../application/ports.js';

/**
 * The default sender: a self-hoster who never sets `EXPO_ACCESS_TOKEN` still
 * gets a working API, and sees in the log exactly what would have been pushed.
 */
export function createConsolePushSender(
  // Called through, not captured: an operator who swaps `console` for a log
  // shipper after boot still sees these lines.
  log: (message: string) => void = (message) => console.info(message),
): PushSender {
  return {
    send: async (messages: readonly PushMessage[]) => {
      for (const message of messages) {
        log(`[push] ${message.data.kind} → ${message.token}: ${message.title} — ${message.body}`);
      }
    },
  };
}
