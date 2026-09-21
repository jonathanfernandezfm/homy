import type { FairnessLabel, LocalDate } from '@homy/domain';
import type { TFunction } from 'i18next';
import { shortDateLabel } from '../../lib/i18n/dates';
import type { SeriesPeak } from './stats-model';

/**
 * The stats screen in words — including the words that stand in for the
 * pictures.
 *
 * Spec §6 asks for contrast, labels on everything, and no colour-only encoding.
 * A chart is the hardest case: a stacked bar says nothing at all to somebody
 * using a screen reader, and "chart" as its label is worse than silence. So
 * every chart here is given an `accessibilityLabel` that states the actual
 * numbers — the total, the range, the busiest day, each person's share — and
 * the drawing itself is hidden from the accessibility tree. What is heard and
 * what is seen say the same thing.
 */

/** The three fairness bands (spec §3.1), and the honest fourth: not enough yet. */
export function balanceLabel(t: TFunction, label: FairnessLabel | null): string {
  switch (label) {
    case 'in_harmony':
      return t('stats.balanceHarmony');
    case 'slightly_tilted':
      return t('stats.balanceTilted');
    case 'out_of_balance':
      return t('stats.balanceOff');
    case null:
      return t('stats.balanceUnknown');
  }
}

/** "Balance 84 out of 100 — In harmony." */
export function balanceSummary(
  t: TFunction,
  score: number | null,
  label: FairnessLabel | null,
): string {
  if (score === null) return `${t('stats.balanceUnknown')}. ${t('stats.balanceUnknownBody')}`;
  return t('stats.balanceSummary', { score, label: balanceLabel(t, label) });
}

export interface SharePart {
  readonly name: string;
  readonly percent: number;
}

/** "Share of the load: Ana 52 per cent, Luis 31 per cent, Mía 17 per cent." */
export function shareSummary(t: TFunction, parts: readonly SharePart[]): string {
  if (parts.length === 0) return t('stats.chartEmpty');
  const spelled = parts
    .map((part) => t('stats.sharePart', { name: part.name, percent: part.percent }))
    .join(', ');
  return t('stats.shareSummary', { parts: spelled });
}

export interface SeriesSummaryInput {
  readonly total: number;
  readonly from: LocalDate;
  readonly to: LocalDate;
  readonly peak: SeriesPeak | null;
}

/**
 * "24 chores logged from 22 Aug to 20 Sep. Busiest: 14 Sep with 6."
 *
 * The peak is what makes a bar chart worth describing at all — the shape of the
 * month is a story about one or two busy days, and a list of thirty numbers is
 * not something anybody listens to.
 */
export function seriesSummary(t: TFunction, input: SeriesSummaryInput): string {
  if (input.total === 0 || input.peak === null) return t('stats.chartEmpty');
  return t('stats.seriesSummary', {
    total: input.total,
    from: shortDateLabel(t, input.from),
    to: shortDateLabel(t, input.to),
    peakDay: shortDateLabel(t, input.peak.bucketStart as LocalDate),
    peak: input.peak.total,
  });
}

export interface ChorePart {
  readonly name: string;
  readonly count: number;
}

/** "Wash the dishes: Ana 6, Luis 2." */
export function choreSummary(t: TFunction, choreName: string, parts: readonly ChorePart[]): string {
  const spelled = parts
    .map((part) => t('stats.chorePart', { name: part.name, count: part.count }))
    .join(', ');
  return t('stats.choreSummary', { chore: choreName, parts: spelled });
}

/** What the top gridline of the series chart stands for. */
export function axisMaxLabel(t: TFunction, max: number, bucket: 'day' | 'week'): string {
  return bucket === 'day'
    ? t('stats.seriesAxisMax', { count: max })
    : t('stats.seriesAxisMaxWeek', { count: max });
}
