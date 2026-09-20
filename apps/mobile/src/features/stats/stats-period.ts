import { addDays, type LocalDate } from '@homy/domain';

/**
 * The periods the stats screen offers, and the dates they mean.
 *
 * Spec §6 asks for "7 d / 30 d / 90 d / all". `stats.summary` answers at most
 * 366 days (`MAX_PERIOD_DAYS`, spec §4) and refuses anything longer with
 * `invalid_period`, so the fourth chip is a year rather than "all time": a chip
 * that is always refused would be a worse product than one that says plainly how
 * far back it reaches.
 *
 * Both ends are inclusive and both are local dates in the *household's* zone,
 * which is the calendar the API buckets by (`summarize-stats.ts`). The screen
 * gets `today` from `useLocalToday`, never from the device's own clock.
 */

export const STATS_PERIODS = ['7d', '30d', '90d', '365d'] as const;

export type StatsPeriodKey = (typeof STATS_PERIODS)[number];

export const DEFAULT_STATS_PERIOD: StatsPeriodKey = '30d';

/** How many days each chip covers, today included. */
export const STATS_PERIOD_DAYS: Readonly<Record<StatsPeriodKey, number>> = {
  '7d': 7,
  '30d': 30,
  '90d': 90,
  '365d': 365,
};

export interface StatsRange {
  readonly from: LocalDate;
  readonly to: LocalDate;
}

/**
 * The window a chip stands for: back from today, today included. A "7 days"
 * chip on a Sunday therefore means Monday to Sunday, not eight days.
 */
export function periodRange(period: StatsPeriodKey, today: LocalDate): StatsRange {
  return { from: addDays(today, -(STATS_PERIOD_DAYS[period] - 1)), to: today };
}

/** Which copy key names the chip. */
export function periodLabelKey(
  period: StatsPeriodKey,
): 'stats.period7' | 'stats.period30' | 'stats.period90' | 'stats.periodYear' {
  switch (period) {
    case '7d':
      return 'stats.period7';
    case '30d':
      return 'stats.period30';
    case '90d':
      return 'stats.period90';
    case '365d':
      return 'stats.periodYear';
  }
}
