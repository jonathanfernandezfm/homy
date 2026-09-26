import { describe, expect, it } from 'vitest';
import * as domain from '../src/index.js';

describe('@homy/domain public surface', () => {
  it('is versioned', () => {
    expect(domain.DOMAIN_VERSION).toBe('0.1.0');
  });

  it.each([
    ['assignment', 'resolveAssignee'],
    ['catalog', 'CHORE_CATALOG'],
    ['entitlements', 'can'],
    ['errors', 'DomainError'],
    ['fairness', 'fairness'],
    ['invite-code', 'normalizeInviteCode'],
    ['local-date', 'parseLocalDate'],
    ['logging', 'pointsForCompletion'],
    ['pass', 'evaluatePass'],
    ['planning', 'planTask'],
    ['points', 'pointsForEffort'],
    ['qr', 'parseQrPayload'],
    ['recurrence', 'nextDueOn'],
    ['reminders', 'isRemindable'],
    ['schemas', 'choreInputSchema'],
    ['streak', 'currentStreak'],
  ])('re-exports %s through the barrel (%s)', (_module, exportName) => {
    expect(domain).toHaveProperty(exportName);
  });
});
