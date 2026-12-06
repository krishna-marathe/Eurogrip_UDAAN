# Feature Completeness Matrix (30 Core Capabilities)

> **Denominator:** `30` audited competition features. **Criteria:** *Implemented* = real DB persistence + server-side logic + UI + automated tests; *Implemented (Controlled/Sandbox)* = implemented with external/sandbox gate; *Simulated* = real DB/math model using synthetic/illustrative inputs.

| # | Feature | Status | Primary Paths | Verification Evidence | Known Limitations | Competition Essential |
|---|---|---|---|---|---|---|
| 1 | Mechanic onboarding | Implemented | `apps/api/src/onboarding/`, `apps/web/src/features/onboarding/` | `phase10.e2e-spec.ts`, `phase10-auth-onboarding.spec.ts` | Public `/register` gated until email/domain ready | Yes |
| 2 | Workshop registration & approval | Implemented | `apps/api/src/workshops/`, `apps/web/src/features/workshops/` | `app.e2e-spec.ts`, `phase2.spec.ts` | Synthetic seed baseline | Yes |
| 3 | Stocking & non-stocking participation | Implemented | `apps/api/prisma/schema.prisma`, `apps/api/src/advocacy/` | `phase5.e2e-spec.ts`, `phase5.spec.ts` | None | Yes |
| 4 | Workshop needs assessment | Implemented | `apps/api/src/passport/`, `apps/web/src/features/passport/` | `phase2.spec.ts`, `phase8-golden-path.spec.ts` | None | Yes |
| 5 | Growth Passport | Implemented | `apps/api/src/passport/`, `GrowthPassportView.tsx` | `phase2.spec.ts`, `05-growth-passport.png` | None | Yes |
| 6 | Needs-to-Value (N2V) scoring engine | Implemented | `packages/shared/src/n2v/`, `apps/api/src/benefits/` | `n2v.spec.ts` (6/6), `phase3.e2e-spec.ts` | Heuristic rubric v1.0 | Yes |
| 7 | Equipment & tool catalog | Implemented | `apps/api/src/benefits/`, `MechanicSupportCatalog.tsx` | `phase3.spec.ts`, `phase8-golden-path.spec.ts` | Planning values are synthetic | Yes |
| 8 | Equipment requests | Implemented | `apps/api/src/benefits/`, `MechanicRequestsView.tsx` | `phase3.e2e-spec.ts`, `phase3.spec.ts` | None | Yes |
| 9 | Regional budget allocation | Implemented | `apps/api/src/budgets/`, `RegionalBudgetDashboard.tsx` | `phase3.e2e-spec.ts` (row-locked `Budget`) | Synthetic INR envelopes | Yes |
| 10 | Approval & rejection workflows | Implemented | `apps/api/src/benefits/`, `RegionalReviewQueue.tsx` | `phase3.e2e-spec.ts`, `phase3.spec.ts` | None | Yes |
| 11 | Procurement management | Implemented (Simulated ERP) | `apps/api/src/procurement/`, `RegionalProcurementPortal.tsx` | `phase4.e2e-spec.ts`, `phase4.spec.ts` | No live supplier/ERP API | Yes |
| 12 | Logistics & equipment delivery | Implemented | `apps/api/src/logistics/`, `DistributorPortal.tsx`, `DealerFulfilmentPortal.tsx` | `phase4.e2e-spec.ts`, `phase4.spec.ts` | Whole-quantity per allocation | Yes |
| 13 | Equipment utilization tracking | Implemented | `apps/api/src/logistics/`, `MechanicTrackingView.tsx` | `phase4.e2e-spec.ts`, `phase4.spec.ts` | None | Yes |
| 14 | Mechanic Influence ID | Implemented | `apps/api/src/workshops/`, `apps/api/src/onboarding/` | `phase2.spec.ts`, `phase10.e2e-spec.ts` | None | Yes |
| 15 | QR & referral generation | Implemented | `apps/api/src/advocacy/`, `MechanicReferPortal.tsx` | `phase5.e2e-spec.ts`, hosted `/m/refer` | QR pixel decoding not automated | Yes |
| 16 | Dealer availability confirmation | Implemented | `apps/api/src/advocacy/`, `PublicReferralPage.tsx` | `phase5.e2e-spec.ts`, `phase5.spec.ts` | Synthetic dealer stock | Yes |
| 17 | Referral fulfilment | Implemented | `apps/api/src/advocacy/`, `DealerAdvocacyPortal.tsx` | `phase5.e2e-spec.ts`, `phase5.spec.ts` | None | Yes |
| 18 | Purchase verification | Implemented | `apps/api/src/advocacy/`, `AdminAdvocacyPortal.tsx` | `phase5.e2e-spec.ts`, `phase5.spec.ts` | Synthetic invoices | Yes |
| 19 | Duplicate & fraud prevention | Implemented | `apps/api/src/workshops/`, `apps/api/src/advocacy/`, `apps/api/src/intelligence/` | `phase5.e2e-spec.ts`, `phase6.e2e-spec.ts` | Rule-based thresholds | Yes |
| 20 | Recognition & skill progression | Implemented | `apps/api/src/recognition/`, `RecognitionIdentityView.tsx`, `PublicIdentityPage.tsx` | `phase7.e2e-spec.ts`, `phase7.spec.ts` | Non-official prototype badge | Yes |
| 21 | Training & learning modules | Implemented | `apps/api/src/learning/`, `LearningCenterView.tsx` | `phase7.e2e-spec.ts`, `phase7.spec.ts` | 8 seeded modules | Yes |
| 22 | Mechanic support (KB & tickets) | Implemented | `apps/api/src/support/`, `SupportCenterView.tsx` | `phase7.e2e-spec.ts`, `phase7.spec.ts` | 6 seeded KB articles | Yes |
| 23 | Dealer network management | Implemented | `apps/api/src/workshops/`, `apps/api/src/onboarding/` | `phase2.spec.ts`, `phase10.e2e-spec.ts` | None | Yes |
| 24 | Regional analytics | Implemented | `apps/api/src/intelligence/`, `IntelligenceDashboard.tsx` | `phase6.e2e-spec.ts`, `phase6.spec.ts` | Excludes `isTestAccount` | Yes |
| 25 | National analytics | Implemented | `apps/api/src/intelligence/`, `NationalGtmAndFraudView.tsx` | `phase6.e2e-spec.ts`, `phase6.spec.ts` | Synthetic GTM targets | Yes |
| 26 | Financial & budget dashboards | Implemented (Illustrative Model) | `packages/shared/src/analytics/`, `FinancialSimulatorView.tsx` | `analytics.spec.ts` (5/5), `phase6.spec.ts` | Illustrative 10k-workshop math | Yes |
| 27 | Advocacy measurement | Implemented | `apps/api/src/advocacy/`, `apps/api/src/intelligence/` | `phase5.e2e-spec.ts`, `phase6.e2e-spec.ts` | Separates attribution vs DiD | Yes |
| 28 | Retention & engagement tracking | Implemented | `apps/api/src/intelligence/`, `TyreHealthView.tsx` | `phase7.e2e-spec.ts`, `phase7.spec.ts` | Pilot 180-day gate synthetic | Yes |
| 29 | Multilingual support (EN/HI/MR) | Implemented | `apps/web/src/i18n/index.ts`, `phase10Resources.ts` | `phase7.spec.ts`, `phase10-auth-onboarding.spec.ts` | Needs native-speaker review | Yes |
| 30 | Mobile responsiveness & PWA | Implemented | `apps/web/public/sw.js`, `manifest.webmanifest`, `offlineDrafts.ts` | `phase7.spec.ts`, hosted SW `v2` check | Offline drafts local to device | Yes |
