import type { TFunction } from 'i18next';
import type { PointsReasonShape } from './ledger-model';

/**
 * What each line of the ledger says.
 *
 * The four reasons the API writes (spec §3) are four different sentences, and
 * each of them has a version with the chore named and one without — a chore
 * deleted outright takes its name with it, and "Logged a chore" is still the
 * truth about the ten points that arrived.
 *
 * The voice stays spec §1's: a pass is "passed on", never "given up", and an
 * undo is "took it back", never "lost".
 */

export function ledgerReasonLabel(
  t: TFunction,
  reason: PointsReasonShape,
  /** Already translated by `translateChoreName`, or `null`. */
  choreName: string | null,
): string {
  switch (reason) {
    case 'chore_log':
      return choreName === null
        ? t('points.reasonChoreLogPlain')
        : t('points.reasonChoreLog', { chore: choreName });
    case 'pass_spent':
      return choreName === null
        ? t('points.reasonPassSpentPlain')
        : t('points.reasonPassSpent', { chore: choreName });
    case 'pass_bonus':
      return choreName === null
        ? t('points.reasonPassBonusPlain')
        : t('points.reasonPassBonus', { chore: choreName });
    case 'undo':
      return choreName === null
        ? t('points.reasonUndoPlain')
        : t('points.reasonUndo', { chore: choreName });
  }
}

/**
 * A signed movement, spelled out for a screen reader: "10 points in", "20
 * points out". The badge beside it shows the number; this is the sentence that
 * says which direction it went, because a minus sign is not read aloud
 * reliably.
 */
export function ledgerDeltaLabel(t: TFunction, delta: number): string {
  return delta >= 0
    ? t('points.earnedLabel', { count: delta })
    : t('points.spentLabel', { count: -delta });
}
