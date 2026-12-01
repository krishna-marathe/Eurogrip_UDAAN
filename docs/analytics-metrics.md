# Eurogrip Udaan — Analytics Metrics & Data Classification

All metrics in the Intelligence Center are tagged with an explicit `DataClassification` enum so operational database metrics are never confused with synthetic assumptions, planning targets, or scenario projections.

## Data Classifications
- `OPERATIONAL_DB`: Computed directly from PostgreSQL tables (`Workshop`, `BenefitAllocation`, `UtilizationReview`, `Referral`, `TyrePurchase`, `AdvocacyEvent`, `Budget`, `BudgetLedgerEntry`, `FraudReviewCase`) on synthetic demo records.
- `SYNTHETIC_DEMO`: Seeded demonstration cohorts/cases used to exercise workflows.
- `IMPORTED_PILOT`: Pilot cohort observations (`PilotObservation`) entered for baseline/endline evaluation.
- `ESTIMATED_IMPACT`: Difference-in-Differences (`calculateDiDImpact`) outputs.
- `PLANNING_TARGET`: Year 3 national GTM state targets (`ProgramTarget`: 25,000 workshops / 500 dealer hubs across 12 states).
- `SCENARIO_PROJECTION`: Sensitivity outputs from the Financial Scenario Simulator (`FinancialScenarioVersion`).

## Key Definitions
- **Active Workshop (90d)**: Verified workshop with at least 1 assessment, support request, or verified advocacy event in the last 90 days.
- **Utilization Rate (%)**: Completed `UtilizationReview` records marked `isInUse = true` divided by total completed reviews.
- **Net Attributed Units**: Sum of `AdvocacyEvent.unitsDelta` (credits minus reversals). **Disclaimer:** Verified purchase attribution is **not** equivalent to incremental sales.
