import type { PushPlatform } from '../../platform/db/schema.js';
import type { AppDeps } from '../../platform/deps.js';
import type { PushTokenRecord } from './ports.js';

export interface RegisterPushTokenInput {
  readonly userId: string;
  readonly token: string;
  readonly platform: PushPlatform;
}

/**
 * The app calls this every time it starts, so it has to be idempotent and it has
 * to be able to change hands: one device, one token, owned by whoever last
 * signed in on it.
 */
export async function registerPushToken(
  deps: AppDeps,
  input: RegisterPushTokenInput,
): Promise<PushTokenRecord> {
  return deps.repos.pushTokens.register({
    id: deps.ids.next(),
    userId: input.userId,
    token: input.token,
    platform: input.platform,
    now: deps.clock.now(),
  });
}

export interface UnregisterPushTokenInput {
  readonly userId: string;
  readonly token: string;
}

/** Signing out. Silent about tokens that are not the caller's, or not there. */
export async function unregisterPushToken(
  deps: AppDeps,
  input: UnregisterPushTokenInput,
): Promise<void> {
  await deps.repos.pushTokens.unregister(input.userId, input.token);
}
