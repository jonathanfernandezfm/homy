import { type LocalDate, toLocalDate } from '@homy/domain';
import { useMemo } from 'react';

/**
 * Today, in the household's own timezone.
 *
 * Every date a screen compares against — a task's `dueOn`, the day a chore was
 * retired, when it was last logged — is a local date in the *household's* zone
 * (spec §3.1), not the reader's. A household in Madrid must not see a chore go
 * overdue because somebody opened the app from Mexico.
 *
 * `revision` is what re-asks the question: pass the `dataUpdatedAt` of the
 * query whose dates are being read, and the day moves when that query
 * refetches — which is also what makes the screen correct after midnight
 * without a timer of its own.
 */
export function useLocalToday(timezone: string | null, revision: number): LocalDate | null {
  // biome-ignore lint/correctness/useExhaustiveDependencies: a refetch re-asks the day
  return useMemo(
    () => (timezone === null ? null : toLocalDate(new Date(), timezone)),
    [timezone, revision],
  );
}
