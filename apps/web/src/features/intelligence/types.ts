export type DataClassification =
  | 'OPERATIONAL_DB'
  | 'SYNTHETIC_DEMO'
  | 'IMPORTED_PILOT'
  | 'ESTIMATED_IMPACT'
  | 'PLANNING_TARGET'
  | 'SCENARIO_PROJECTION';

export const CLASSIFICATION_STYLES: Record<
  DataClassification,
  { label: string; className: string }
> = {
  OPERATIONAL_DB: {
    label: 'Operational DB (Demo Records)',
    className: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  },
  SYNTHETIC_DEMO: {
    label: 'Synthetic Demo',
    className: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  IMPORTED_PILOT: {
    label: 'Pilot Observation',
    className: 'bg-sky-50 text-sky-800 border-sky-200',
  },
  ESTIMATED_IMPACT: {
    label: 'Estimated Impact (DiD)',
    className: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  },
  PLANNING_TARGET: {
    label: 'Planning Target',
    className: 'bg-slate-100 text-slate-800 border-slate-300',
  },
  SCENARIO_PROJECTION: {
    label: 'Scenario Projection',
    className: 'bg-purple-50 text-purple-800 border-purple-200',
  },
};

export function formatInrFromPaise(paise: number): string {
  const inr = paise / 100;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(inr);
}

export function formatCroresFromPaise(paise: number): string {
  const cr = paise / 100 / 10_000_000;
  return `₹${cr.toFixed(2)} Cr`;
}

export interface OverviewResponse {
  dataClassification: DataClassification;
  classificationNote: string;
  scope: string;
  freshnessTimestamp: string;
  kpis: {
    verifiedEnrolledWorkshops: { value: number; definition: string };
    activeWorkshops90d: {
      value: number;
      numerator: number;
      denominator: number;
      definition: string;
    };
    activeParticipationRatePct: { value: number | null };
    stockingWorkshops: number;
    nonStockingWorkshops: number;
    participatingClusters: number;
    equipmentAllocations: number;
    deliveredEquipment: number;
    utilizationRatePct: number | null;
    utilizationReviewCoveragePct: number | null;
    generatedReferrals: number;
    verifiedPurchases: number;
    netAttributedUnits: number;
    budgetAllocatedPaise: number;
    budgetReservedPaise: number;
    budgetCommittedPaise: number;
    budgetSpentPaise: number;
    openFraudCases: number;
  };
}
