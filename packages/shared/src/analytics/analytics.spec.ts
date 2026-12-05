import { describe, expect, it } from 'vitest';
import {
  calculateBudgetAffordability,
  calculateDiDImpact,
  calculateFinancialScenario,
  calculateThreeYearRollout,
} from './index';

describe('Analytics & Financial Engines (Phase 6)', () => {
  it('computes Difference-in-Differences (DiD) impact for complete cohorts', () => {
    const res = calculateDiDImpact({
      treatmentBefore: 200,
      treatmentAfter: 320,
      comparisonBefore: 200,
      comparisonAfter: 240,
      treatmentWorkshops: 60,
      comparisonWorkshops: 60,
      treatmentMonths: 6,
      comparisonMonths: 6,
      recShareTreatmentBeforePct: 18,
      recShareTreatmentAfterPct: 32,
      recShareComparisonBeforePct: 18,
      recShareComparisonAfterPct: 22,
    });

    expect(res.status).toBe('COMPUTED');
    expect(res.treatmentDelta).toBe(120);
    expect(res.comparisonDelta).toBe(40);
    expect(res.rawDifference).toBe(80);
    expect(res.recommendationShareDiffPp).toBe(10);
  });

  it('returns INSUFFICIENT_EVIDENCE when any DiD cell is missing', () => {
    const res = calculateDiDImpact({
      treatmentBefore: 200,
      treatmentAfter: null,
      comparisonBefore: 200,
      comparisonAfter: 240,
    });

    expect(res.status).toBe('INSUFFICIENT_EVIDENCE');
    expect(res.rawDifference).toBeNull();
  });

  it('computes 10,000-workshop financial scenario and budget affordability', () => {
    const scenario = calculateFinancialScenario({
      enrolledWorkshops: 10000,
      activeParticipationRate: 0.7,
      incrementalTyresPerActive: 10,
      exposureFactor: 1,
      realizationPerTyrePaise: 150000,
      contributionPerTyrePaise: 20000,
      variableCostPerEnrolledPaise: 110000,
      fixedCostPaise: 300000000,
    });

    expect(scenario.activeWorkshops).toBe(7000);
    expect(scenario.incrementalTyres).toBe(70000);
    expect(scenario.totalCostPaise).toBe(1400000000); // ₹1.40 Cr
    expect(scenario.incrementalContributionPaise).toBe(1400000000);
    expect(scenario.netContributionPaise).toBe(0);

    const afford = calculateBudgetAffordability({
      buRevenuePaise: 1_000_000_000_000,
      gtmBenchmarkRate: 0.0175,
      udaanShareRate: 0.2,
      fixedCostPaise: 300_000_000,
      variableCostPerWorkshopPaise: 110_000,
    });

    expect(afford.availableBudgetPaise).toBe(3_500_000_000); // ₹3.50 Cr
    expect(afford.affordableWorkshops).toBe(29090);
  });

  it('computes 3-year rollout full-exposure vs gradual onboarding stress', () => {
    const rollout = calculateThreeYearRollout(20000);
    expect(rollout.fullExposure.yearly).toHaveLength(3);
    expect(rollout.gradualOnboardingStress.yearly).toHaveLength(3);
    expect(rollout.fullExposure.cumulativeCostPaise).toBe(4680000000); // ₹4.68 Cr
    expect(rollout.fullExposure.cumulativeRoiPercent).toBeCloseTo(11.6, 0);
    expect(rollout.gradualOnboardingStress.cumulativeRoiPercent).toBeCloseTo(-26.7, 0);
  });

  it('normalizes unequal pilot exposure and preserves negative DiD results', () => {
    const res = calculateDiDImpact({
      treatmentBefore: 100,
      treatmentAfter: 110,
      comparisonBefore: 100,
      comparisonAfter: 130,
      treatmentWorkshops: 50,
      comparisonWorkshops: 40,
      treatmentMonths: 6,
      comparisonMonths: 4,
    });

    expect(res.status).toBe('COMPUTED');
    expect(res.rawDifference).toBe(-20);
    expect(res.normalizedDifferencePerWorkshopMonth).toBeLessThan(0);
  });
});
