# Eurogrip Udaan — Pilot Impact Measurement (Difference-in-Differences)

## Methodology
`calculateDiDImpact` in `packages/shared/src/analytics/index.ts` compares:
- **Intervention Change**: `treatmentAfter - treatmentBefore`
- **Comparison Change**: `comparisonAfter - comparisonBefore`
- **Raw DiD Effect**: `(treatmentAfter - treatmentBefore) - (comparisonAfter - comparisonBefore)`
- **Normalized DiD**: Difference per workshop-month when both `workshopCount` and `exposureMonths` are provided.
- **Recommendation Share Shift**: `(recShareTreatmentAfterPct - recShareTreatmentBeforePct) - (recShareComparisonAfterPct - recShareComparisonBeforePct)` in percentage points (pp).

## Guardrails
- If any of the 4 cells (`treatmentBefore`, `treatmentAfter`, `comparisonBefore`, `comparisonAfter`) is missing, the engine returns `INSUFFICIENT_EVIDENCE` with `null` effect values.
- Negative DiD effects are surfaced with an explicit warning and never hidden.
- Seeded demo cohort `PILOT-MH-2026-DEMO` demonstrates `200 -> 320` (Intervention) vs `200 -> 240` (Comparison) yielding `+80 tyres` and `+10 pp` recommendation share shift.
