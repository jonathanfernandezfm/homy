import { describe, expect, it } from 'vitest';
import { DOMAIN_ERROR_REASONS, DomainError, isDomainError } from '../src/index.js';

describe('DomainError', () => {
  it('carries a stable reason and a readable message', () => {
    const error = new DomainError('insufficient_points');
    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe('DomainError');
    expect(error.reason).toBe('insufficient_points');
    expect(error.message).toBe('insufficient_points');
  });

  it('keeps an explicit message while preserving the reason', () => {
    const error = new DomainError('not_assignee', 'Only the assignee can pass this task');
    expect(error.message).toBe('Only the assignee can pass this task');
    expect(error.reason).toBe('not_assignee');
  });

  it('is recognisable across the API boundary', () => {
    expect(isDomainError(new DomainError('chore_archived'))).toBe(true);
    expect(isDomainError(new Error('chore_archived'))).toBe(false);
    expect(isDomainError({ reason: 'chore_archived' })).toBe(false);
    expect(isDomainError(null)).toBe(false);
  });

  it('enumerates every reason the rules can produce, without duplicates', () => {
    expect(new Set(DOMAIN_ERROR_REASONS).size).toBe(DOMAIN_ERROR_REASONS.length);
    for (const reason of [
      'task_not_open',
      'not_assignee',
      'not_rotating',
      'already_passed',
      'insufficient_points',
      'no_receiver',
      'done_at_out_of_range',
      'not_owner',
      'undo_window_expired',
      'already_undone',
      'undo_would_overdraw',
      'invalid_invite_code',
      'not_a_member',
      'owner_required',
      'chore_archived',
    ]) {
      expect(DOMAIN_ERROR_REASONS).toContain(reason);
    }
  });
});
