/**
 * Every failure the domain rules can report. The API maps these onto tRPC
 * codes and the app translates them, so the strings are part of the contract.
 */
export const DOMAIN_ERROR_REASONS = [
  // Pass
  'task_not_open',
  'not_assignee',
  'not_rotating',
  'already_passed',
  'insufficient_points',
  'no_receiver',
  // Logging
  'done_at_out_of_range',
  'not_owner',
  'undo_window_expired',
  'already_undone',
  'undo_would_overdraw',
  // Membership and chores
  'invalid_invite_code',
  'not_a_member',
  'owner_required',
  'chore_archived',
] as const;

export type DomainErrorReason = (typeof DOMAIN_ERROR_REASONS)[number];

export class DomainError extends Error {
  readonly reason: DomainErrorReason;

  constructor(reason: DomainErrorReason, message?: string) {
    super(message ?? reason);
    this.name = 'DomainError';
    this.reason = reason;
  }
}

export function isDomainError(value: unknown): value is DomainError {
  return value instanceof DomainError;
}
