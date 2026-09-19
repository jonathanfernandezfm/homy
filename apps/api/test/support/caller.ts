import { TRPCError } from '@trpc/server';
import { expect } from 'vitest';
import type { AppDeps } from '../../src/platform/deps.js';
import { createCaller } from '../../src/router.js';

export function callerFor(deps: AppDeps, userId: string | null, clientIp: string | null = null) {
  return createCaller({ deps, userId, clientIp });
}

/** Asserts a procedure failed with a given tRPC code and machine-readable reason. */
export async function expectTrpcFailure(
  promise: Promise<unknown>,
  code: TRPCError['code'],
  reason: string,
): Promise<void> {
  const error = await promise.then(
    () => null,
    (caught: unknown) => caught,
  );

  expect(error, 'expected the procedure to fail').toBeInstanceOf(TRPCError);
  const failure = error as TRPCError;
  expect({ code: failure.code, reason: failure.message }).toEqual({ code, reason });
}
