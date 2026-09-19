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

const t = initTRPC.context<RequestContext>().create({
  transformer: superjson,
  errorFormatter({ shape, error }) {
    return { ...shape, data: { ...shape.data, reason: reasonOf(error) } };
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

const householdInput = z.object({ householdId: z.string().min(1) });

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
