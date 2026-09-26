import type { DomainErrorReason } from '@homy/domain';

/** The subset of tRPC codes this API ever produces. */
export type FailureCode =
  | 'BAD_REQUEST'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'PRECONDITION_FAILED'
  | 'TOO_MANY_REQUESTS';

/**
 * A failure the application layer reports without knowing about HTTP or tRPC.
 * `reason` is part of the client contract exactly like `DomainError.reason`:
 * the app translates it, so never reword one without updating the app.
 */
export class AppError extends Error {
  readonly code: FailureCode;
  readonly reason: AppErrorReason;

  constructor(code: FailureCode, reason: AppErrorReason, message?: string) {
    super(message ?? reason);
    this.name = 'AppError';
    this.code = code;
    this.reason = reason;
  }
}

export type AppErrorReason =
  | 'not_authenticated'
  | 'household_not_found'
  | 'member_not_found'
  | 'user_not_found'
  | 'cannot_remove_self'
  | 'invite_code_unavailable'
  | 'rate_limited'
  | 'chore_not_found'
  | 'task_not_found'
  | 'log_not_found'
  /** Kudos on a log that was taken back: it is not in anybody's feed any more. */
  | 'log_undone'
  /** A stats period that runs backwards or is longer than this API reads. */
  | 'invalid_period'
  | 'invalid_assignment'
  /** Web Push is off on this deployment: no VAPID keys, so nothing to subscribe to. */
  | 'web_push_disabled'
  /** An endpoint this API may not call, or keys a payload cannot be encrypted to. */
  | 'invalid_push_subscription';

export const unauthenticated = (): AppError => new AppError('UNAUTHORIZED', 'not_authenticated');
export const notFound = (reason: AppErrorReason): AppError => new AppError('NOT_FOUND', reason);
export const badRequest = (reason: AppErrorReason): AppError => new AppError('BAD_REQUEST', reason);
export const rateLimited = (retryAfterMs: number): AppError =>
  new AppError('TOO_MANY_REQUESTS', 'rate_limited', `Try again in ${retryAfterMs} ms`);

/** Every failure this API reports carries a stable machine-readable reason. */
export type FailureReason = DomainErrorReason | AppErrorReason;

export function isAppError(value: unknown): value is AppError {
  return value instanceof AppError;
}
