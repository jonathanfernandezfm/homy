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
  const total = efforts.reduce((sum, entry) => sum + entry.effort, 0);
  const shares = efforts.map((entry) => ({
    memberId: entry.memberId,
    effort: entry.effort,
    share: total === 0 ? 0 : entry.effort / total,
  }));

  const memberCount = efforts.length;
  if (memberCount < 2 || total === 0) return { shares, balanceScore: null, label: null };

  const fairShare = 1 / memberCount;
  const deviation = shares.reduce((sum, entry) => sum + Math.abs(entry.share - fairShare), 0);
  const balanceScore = Math.round(100 * (1 - deviation / (2 * (1 - fairShare))));
  return { shares, balanceScore, label: fairnessLabel(balanceScore) };
}
