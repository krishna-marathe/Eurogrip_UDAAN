export interface DiDInput {
  treatmentBefore: number | null | undefined;
  treatmentAfter: number | null | undefined;
  comparisonBefore: number | null | undefined;
  comparisonAfter: number | null | undefined;
  treatmentWorkshops?: number;
  comparisonWorkshops?: number;
  treatmentMonths?: number;
  comparisonMonths?: number;
  recShareTreatmentBeforePct?: number;
  recShareTreatmentAfterPct?: number;
  recShareComparisonBeforePct?: number;
  recShareComparisonAfterPct?: number;
}

export interface DiDResult {
  status: 'COMPUTED' | 'INSUFFICIENT_EVIDENCE';
  rawDifference: number | null;
  treatmentDelta: number | null;
  comparisonDelta: number | null;
  normalizedDifferencePerWorkshopMonth: number | null;
  recommendationShareDiffPp: number | null;
}

export function calculateDiDImpact(input: DiDInput): DiDResult {
  const {
    treatmentBefore,
    treatmentAfter,
    comparisonBefore,
    comparisonAfter,
  } = input;

  if (
    treatmentBefore === null ||
    treatmentBefore === undefined ||
    treatmentAfter === null ||
    treatmentAfter === undefined ||
    comparisonBefore === null ||
    comparisonBefore === undefined ||
    comparisonAfter === null ||
    comparisonAfter === undefined
  ) {
    return {
      status: 'INSUFFICIENT_EVIDENCE',
      rawDifference: null,
      treatmentDelta: null,
      comparisonDelta: null,
      normalizedDifferencePerWorkshopMonth: null,
      recommendationShareDiffPp: null,
    };
  }

  const treatmentDelta = treatmentAfter - treatmentBefore;
  const comparisonDelta = comparisonAfter - comparisonBefore;
  const rawDifference = treatmentDelta - comparisonDelta;

  let normalizedDifferencePerWorkshopMonth: number | null = null;
  if (
    input.treatmentWorkshops &&
    input.comparisonWorkshops &&
    input.treatmentMonths &&
    input.comparisonMonths
  ) {
    const tDenom = input.treatmentWorkshops * input.treatmentMonths;
    const cDenom = input.comparisonWorkshops * input.comparisonMonths;
    normalizedDifferencePerWorkshopMonth = Number(
      (treatmentDelta / tDenom - comparisonDelta / cDenom).toFixed(4),
    );
  }

  let recommendationShareDiffPp: number | null = null;
  if (
    input.recShareTreatmentBeforePct !== undefined &&
    input.recShareTreatmentAfterPct !== undefined &&
    input.recShareComparisonBeforePct !== undefined &&
    input.recShareComparisonAfterPct !== undefined
  ) {
    const tRecDelta =
      input.recShareTreatmentAfterPct - input.recShareTreatmentBeforePct;
    const cRecDelta =
      input.recShareComparisonAfterPct - input.recShareComparisonBeforePct;
    recommendationShareDiffPp = Number((tRecDelta - cRecDelta).toFixed(2));
  }

  return {
    status: 'COMPUTED',
    rawDifference,
    treatmentDelta,
    comparisonDelta,
    normalizedDifferencePerWorkshopMonth,
    recommendationShareDiffPp,
  };
}

export interface FinancialScenarioInput {
  enrolledWorkshops: number;
  activeParticipationRate: number; // 0..1
  incrementalTyresPerActive: number;
  exposureFactor: number; // 0..1
  realizationPerTyrePaise: number;
  contributionPerTyrePaise: number;
  variableCostPerEnrolledPaise: number;
  fixedCostPaise: number;
}

export interface FinancialScenarioOutput {
  activeWorkshops: number;
  incrementalTyres: number;
  incrementalRevenuePaise: number;
  incrementalContributionPaise: number;
  totalCostPaise: number;
  netContributionPaise: number;
  roiPercent: number;
  breakEvenTyres: number;
  breakEvenTyresPerActive: number;
}

export function calculateFinancialScenario(
  input: FinancialScenarioInput,
): FinancialScenarioOutput {
  if (
    input.enrolledWorkshops <= 0 ||
    input.activeParticipationRate < 0 ||
    input.activeParticipationRate > 1 ||
    input.exposureFactor < 0 ||
    input.exposureFactor > 1 ||
    input.contributionPerTyrePaise <= 0
  ) {
    throw new RangeError('Invalid financial scenario inputs');
  }

  const activeWorkshops = Math.round(
    input.enrolledWorkshops * input.activeParticipationRate,
  );
  const incrementalTyres = Math.round(
    activeWorkshops * input.incrementalTyresPerActive * input.exposureFactor,
  );
  const incrementalRevenuePaise =
    incrementalTyres * input.realizationPerTyrePaise;
  const incrementalContributionPaise =
    incrementalTyres * input.contributionPerTyrePaise;
  const totalCostPaise =
    input.enrolledWorkshops * input.variableCostPerEnrolledPaise +
    input.fixedCostPaise;
  const netContributionPaise = incrementalContributionPaise - totalCostPaise;
  const roiPercent =
    totalCostPaise > 0
      ? Number(((netContributionPaise / totalCostPaise) * 100).toFixed(2))
      : 0;
  const breakEvenTyres = Math.ceil(
    totalCostPaise / input.contributionPerTyrePaise,
  );
  const breakEvenTyresPerActive =
    activeWorkshops > 0
      ? Number((breakEvenTyres / activeWorkshops).toFixed(2))
      : 0;

  return {
    activeWorkshops,
    incrementalTyres,
    incrementalRevenuePaise,
    incrementalContributionPaise,
    totalCostPaise,
    netContributionPaise,
    roiPercent,
    breakEvenTyres,
    breakEvenTyresPerActive,
  };
}

export interface BudgetAffordabilityInput {
  buRevenuePaise: number;
  gtmBenchmarkRate: number; // e.g. 0.0175 for 1.75%
  udaanShareRate: number; // e.g. 0.20 for 20%
  fixedCostPaise: number;
  variableCostPerWorkshopPaise: number;
}

export function calculateBudgetAffordability(
  input: BudgetAffordabilityInput,
) {
  const availableBudgetPaise = Math.round(
    input.buRevenuePaise * input.gtmBenchmarkRate * input.udaanShareRate,
  );
  const remainingForVariable = Math.max(
    0,
    availableBudgetPaise - input.fixedCostPaise,
  );
  const affordableWorkshops =
    input.variableCostPerWorkshopPaise > 0
      ? Math.floor(remainingForVariable / input.variableCostPerWorkshopPaise)
      : 0;

  return {
    availableBudgetPaise,
    affordableWorkshops,
  };
}

export function calculateThreeYearRollout(
  contributionPerTyrePaise = 20000,
) {
  const years = [
    {
      year: 1,
      yearEndWorkshops: 1000,
      avgEnrolledStress: 500,
      activeRate: 0.6,
      tyresPerActive: 6,
      plannedCostPaise: 230000000, // ₹23 lakh
    },
    {
      year: 2,
      yearEndWorkshops: 10000,
      avgEnrolledStress: 5500,
      activeRate: 0.7,
      tyresPerActive: 10,
      plannedCostPaise: 1400000000, // ₹140 lakh
    },
    {
      year: 3,
      yearEndWorkshops: 25000,
      avgEnrolledStress: 17500,
      activeRate: 0.75,
      tyresPerActive: 10,
      plannedCostPaise: 3050000000, // ₹305 lakh
    },
  ];

  const computeScenario = (useStressAvg: boolean) => {
    let cumulativeCostPaise = 0;
    let cumulativeContributionPaise = 0;

    const yearly = years.map((y) => {
      const baseWs = useStressAvg ? y.avgEnrolledStress : y.yearEndWorkshops;
      const active = Math.round(baseWs * y.activeRate);
      const tyres = active * y.tyresPerActive;
      const contributionPaise = tyres * contributionPerTyrePaise;
      cumulativeCostPaise += y.plannedCostPaise;
      cumulativeContributionPaise += contributionPaise;
      return {
        year: y.year,
        workshops: baseWs,
        activeWorkshops: active,
        incrementalTyres: tyres,
        contributionPaise,
        costPaise: y.plannedCostPaise,
      };
    });

    const netContributionPaise =
      cumulativeContributionPaise - cumulativeCostPaise;
    const cumulativeRoiPercent = Number(
      ((netContributionPaise / cumulativeCostPaise) * 100).toFixed(1),
    );

    return {
      yearly,
      cumulativeCostPaise,
      cumulativeContributionPaise,
      netContributionPaise,
      cumulativeRoiPercent,
    };
  };

  return {
    fullExposure: computeScenario(false),
    gradualOnboardingStress: computeScenario(true),
  };
}
