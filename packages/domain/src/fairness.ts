export interface MemberEffort {
  readonly memberId: string;
  /** Points logged plus points credited for passing, over the period. */
  readonly effort: number;
}

export interface MemberShare extends MemberEffort {
  /** Fraction of the household's total effort; 0 when nobody did anything. */
  readonly share: number;
}

export type FairnessLabel = 'in_harmony' | 'slightly_tilted' | 'out_of_balance';

export interface Fairness {
  readonly shares: readonly MemberShare[];
  /** 100 = perfectly even, 0 = one member carries everything. */
  readonly balanceScore: number | null;
  readonly label: FairnessLabel | null;
}

const IN_HARMONY_FROM = 85;
const SLIGHTLY_TILTED_FROM = 65;

export function fairnessLabel(balanceScore: number): FairnessLabel {
  if (balanceScore >= IN_HARMONY_FROM) return 'in_harmony';
  return balanceScore >= SLIGHTLY_TILTED_FROM ? 'slightly_tilted' : 'out_of_balance';
}

/**
 * Turns per-member effort into shares and a single balance score. Every member
 * passed in counts toward the fair share, including those who did nothing, so a
 * silent member visibly tilts the household.
 */
export function fairness(efforts: readonly MemberEffort[]): Fairness {
  // A negative effort should never happen, but a caller passing one through
  // must not be able to drag another member's share below zero or above one.
  const credited = efforts.map((entry) => Math.max(0, entry.effort));
  const total = credited.reduce((sum, value) => sum + value, 0);
  const validTotal = Number.isFinite(total) && total > 0;
  const shares = efforts.map((entry, index) => ({
    memberId: entry.memberId,
    effort: entry.effort,
    share: validTotal ? (credited[index] ?? 0) / total : 0,
  }));

  const memberCount = efforts.length;
  if (memberCount < 2 || !validTotal) return { shares, balanceScore: null, label: null };

  const fairShare = 1 / memberCount;
  const deviation = shares.reduce((sum, entry) => sum + Math.abs(entry.share - fairShare), 0);
  const rawScore = Math.round(100 * (1 - deviation / (2 * (1 - fairShare))));
  // Clamping through Math.max/Math.min also folds a rounding artifact of -0
  // into a plain +0.
  const balanceScore = Math.min(100, Math.max(0, rawScore));
  return { shares, balanceScore, label: fairnessLabel(balanceScore) };
}
