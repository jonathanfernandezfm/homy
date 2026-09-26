import { DomainError, type DomainErrorReason, isDomainError } from '@homy/domain';
import { initTRPC, TRPCError } from '@trpc/server';
import superjson from 'superjson';
import { z } from 'zod';
import type { AppDeps } from './deps.js';
import { type FailureCode, type FailureReason, isAppError, unauthenticated } from './errors.js';

export interface RequestContext {
  readonly deps: AppDeps;
  /** Resolved from the better-auth session; `null` for anonymous callers. */
  readonly userId: string | null;
  /**
   * The client address resolved once per request (`TRUST_PROXY`, §7); `null`
   * when there is no socket to ask. Rate limits key on it.
   */
  readonly clientIp: string | null;
}

/**
 * The single place a domain failure becomes an HTTP-shaped one. `reason`
 * travels to the client in `error.data.reason` so the app can translate it.
 */
const DOMAIN_ERROR_CODES: Readonly<Record<DomainErrorReason, FailureCode>> = {
  // Who you are, not what you asked for.
  not_a_member: 'FORBIDDEN',
  owner_required: 'FORBIDDEN',
  not_assignee: 'FORBIDDEN',
  not_owner: 'FORBIDDEN',
  // The thing you named does not exist for you.
  invalid_invite_code: 'NOT_FOUND',
  // The request is well formed but the state says no.
  task_not_open: 'BAD_REQUEST',
  not_rotating: 'BAD_REQUEST',
  already_passed: 'BAD_REQUEST',
  insufficient_points: 'BAD_REQUEST',
  no_receiver: 'BAD_REQUEST',
  done_at_out_of_range: 'BAD_REQUEST',
  undo_window_expired: 'BAD_REQUEST',
  already_undone: 'BAD_REQUEST',
  undo_would_overdraw: 'BAD_REQUEST',
  chore_archived: 'BAD_REQUEST',
};

function failureOf(cause: unknown): { code: FailureCode; reason: FailureReason } | null {
  if (isDomainError(cause)) return { code: DOMAIN_ERROR_CODES[cause.reason], reason: cause.reason };
  if (isAppError(cause)) return { code: cause.code, reason: cause.reason };
  return null;
}

/** The `reason` an already-mapped tRPC error carries, if any. */
function reasonOf(error: TRPCError): FailureReason | null {
  return failureOf(error.cause)?.reason ?? null;
}

/** All a client learns about a failure this API did not plan for. */
const INTERNAL_ERROR = 'internal_error';

/**
 * Whether the error was authored for a client. Everything else — a driver
 * error carrying the failed SQL and its parameters, a filesystem path, a
 * library's internals — is an implementation detail the caller must not see.
 */
function isClientSafe(error: TRPCError): boolean {
  if (failureOf(error.cause) !== null) return true;
  // Input rejected before any use-case ran: the message names the field.
  return error.code === 'BAD_REQUEST' && error.cause instanceof z.ZodError;
}

/**
 * A realtime stream is quiet most of the time, and reverse proxies and mobile
 * networks close connections that look idle. A comment line every 10 s keeps
 * it open; a client that has heard nothing for 25 s — not even a ping — treats
 * the connection as dead and reconnects, which is how a phone that silently
 * lost its network finds out.
 */
export const SSE_PING_INTERVAL_MS = 10_000;
export const SSE_RECONNECT_AFTER_INACTIVITY_MS = 25_000;

const t = initTRPC.context<RequestContext>().create({
  transformer: superjson,
  sse: {
    ping: { enabled: true, intervalMs: SSE_PING_INTERVAL_MS },
    client: { reconnectAfterInactivityMs: SSE_RECONNECT_AFTER_INACTIVITY_MS },
  },
  // Stack traces leak filesystem paths and library versions. Not in any
  // environment: a staging deployment is as public as a production one.
  isDev: false,
  errorFormatter({ shape, error }) {
    if (isClientSafe(error)) {
      return { ...shape, data: { ...shape.data, reason: reasonOf(error) } };
    }

    // The operator still gets the whole thing, on the server, where it belongs.
    console.error('[trpc] unhandled failure', shape.data.path ?? '<unknown path>', error);
    return {
      ...shape,
      message: INTERNAL_ERROR,
      data: { ...shape.data, reason: null },
    };
  },
});

/**
 * Turns the application's own failures into tRPC errors. Runs outermost so it
 * also catches failures thrown by the middlewares below it.
 */
const mapFailures = t.middleware(async ({ next }) => {
  const result = await next();
  if (!result.ok) {
    const failure = failureOf(result.error.cause);
    if (failure !== null) {
      throw new TRPCError({
        code: failure.code,
        message: failure.reason,
        cause: result.error.cause,
      });
    }
  }
  return result;
});

const requireUser = t.middleware(({ ctx, next }) => {
  if (ctx.userId === null) throw unauthenticated();
  return next({ ctx: { userId: ctx.userId } });
});

/**
 * Every id this API accepts from a client. Control characters are rejected
 * here: no id the API ever issues contains one, and Postgres refuses a NUL
 * outright, which would otherwise turn a typo into a 500 carrying the
 * statement that failed.
 */
export const idSchema = z
  .string()
  .min(1)
  .max(128)
  .refine((value) => !/\p{Cc}/u.test(value), { message: 'must not contain control characters' });

const householdInput = z.object({ householdId: idSchema });

export const router = t.router;
export const createCallerFactory = t.createCallerFactory;

export const publicProcedure = t.procedure.use(mapFailures);

/** Requires a session; `ctx.userId` is a string from here down. */
export const authedProcedure = publicProcedure.use(requireUser);

/**
 * Takes `householdId` and proves the caller is an active member of it, so no
 * use-case below ever has to re-check household scoping (spec §9).
 */
export const memberProcedure = authedProcedure
  .input(householdInput)
  .use(async ({ ctx, input, next }) => {
    const member = await ctx.deps.repos.members.findByHouseholdAndUser(
      input.householdId,
      ctx.userId,
    );
    if (member === null || member.leftAt !== null) throw new DomainError('not_a_member');
    return next({ ctx: { member } });
  });

/** A member procedure that additionally requires the `owner` role. */
export const ownerProcedure = memberProcedure.use(({ ctx, next }) => {
  if (ctx.member.role !== 'owner') throw new DomainError('owner_required');
  return next();
});
