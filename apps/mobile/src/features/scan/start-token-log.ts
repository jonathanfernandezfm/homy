import type { ScanReading } from './scan-input';

/**
 * Whether the `q/[token]` screen should send its log now.
 *
 * Three conditions, and every one of them has cost somebody a duplicate chore in
 * some app or other, so they are here rather than inline in an effect that
 * re-runs whenever the gate flips or a hook identity changes.
 *
 * - `ready` is `useGateReady()`. Firing before it is a request on behalf of
 *   somebody who may be on their way back to the sign-in screen.
 * - A token the domain refused is not logged, it is explained.
 * - `alreadyStarted` is the mount's own latch: the effect re-runs for reasons
 *   that are not a new intention to log, and one visit to a sticker is one log.
 */
export interface StartTokenLogInput {
  readonly ready: boolean;
  readonly reading: ScanReading;
  readonly alreadyStarted: boolean;
}

export function shouldStartTokenLog(input: StartTokenLogInput): boolean {
  if (!input.ready) return false;
  if (input.reading.kind !== 'token') return false;
  return !input.alreadyStarted;
}
