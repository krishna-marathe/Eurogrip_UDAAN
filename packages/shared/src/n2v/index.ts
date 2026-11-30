export interface N2VInputs {
  need: number;
  utilization: number;
  businessImpact: number;
  costEffectiveness: number;
  priorHistory?: number | null;
}

export type N2VPriorityTier = 'HIGH' | 'STANDARD' | 'LOWER';

export interface N2VResult {
  score: number;
  tier: N2VPriorityTier;
  normalizedHistory: number;
}

function assertRating(name: string, value: number): void {
  if (!Number.isInteger(value) || value < 1 || value > 5) {
    throw new RangeError(`${name} must be an integer between 1 and 5`);
  }
}

/**
 * Deterministic Needs-to-Value (N2V) score:
 * (35*N + 25*U + 20*B + 15*C + 5*H) / 5 -> 20 to 100 scale.
 * Prior history defaults to neutral 3 when no prior delivered tools exist.
 */
export function calculateN2VScore(inputs: N2VInputs): N2VResult {
  assertRating('need', inputs.need);
  assertRating('utilization', inputs.utilization);
  assertRating('businessImpact', inputs.businessImpact);
  assertRating('costEffectiveness', inputs.costEffectiveness);

  const normalizedHistory = inputs.priorHistory ?? 3;
  assertRating('priorHistory', normalizedHistory);

  const score =
    (35 * inputs.need +
      25 * inputs.utilization +
      20 * inputs.businessImpact +
      15 * inputs.costEffectiveness +
      5 * normalizedHistory) /
    5;

  const tier: N2VPriorityTier =
    score >= 80 ? 'HIGH' : score >= 60 ? 'STANDARD' : 'LOWER';

  return { score, tier, normalizedHistory };
}
