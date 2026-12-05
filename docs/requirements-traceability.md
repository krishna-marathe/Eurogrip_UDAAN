# Requirements Traceability & Evidence Audit (Phase 8.1)

Status definitions: `IMPLEMENTED_AND_VERIFIED`, `IMPLEMENTED_NOT_FULLY_VERIFIED`, `PARTIALLY_IMPLEMENTED`, `NOT_IMPLEMENTED`, `DEFERRED_BY_DESIGN`.

| # | Workflow | Frontend Screen | Backend Endpoint(s) | Prisma Model(s) | Verification Evidence | Status | Known Limitations |
|---|---|---|---|---|---|---|---|
| 1 | Workshop onboarding & verification | `WorkshopRegistrationForm`, `WorkshopDetailPage` | `POST /workshops`, `POST /workshops/:id/verify` | `Workshop`, `WorkshopVerification` | `phase2.spec.ts` | IMPLEMENTED_AND_VERIFIED | Synthetic demo territories |
| 2 | Stocking & non-stocking participation | `WorkshopListPanel`, `MechanicPortal` | `GET /workshops`, `POST /workshops` | `Workshop` | `phase2.spec.ts`, `phase5.e2e-spec.ts` | IMPLEMENTED_AND_VERIFIED | — |
| 3 | Growth Passport | `GrowthPassportView` | `GET /workshops/:id/passport` | `GrowthPassport` | `phase2.spec.ts` | IMPLEMENTED_AND_VERIFIED | — |
| 4 | Equipment & needs assessment | `NeedsAssessmentForm` | `POST /workshops/:id/assessments` | `WorkshopAssessment`, `WorkshopEquipment` | `phase2.spec.ts` | IMPLEMENTED_AND_VERIFIED | — |
| 5 | Needs-to-Value Engine | `FieldAssessmentQueue` | `POST /benefit-requests/:id/review` | `NeedAssessment` | `n2v.spec.ts`, `phase3.spec.ts` (91/100) | IMPLEMENTED_AND_VERIFIED | — |
| 6 | Benefit catalog & support requests | `MechanicSupportCatalog`, `MechanicRequestsView` | `GET /benefits/catalog`, `POST /benefit-requests` | `BenefitCatalogItem`, `BenefitRequest` | `phase3.spec.ts` | IMPLEMENTED_AND_VERIFIED | — |
| 7 | Annual workshop support limits | `RegionalRequestDetail` | `POST /benefit-requests/:id/approve` | `WorkshopSupportLimit` | `phase3.e2e-spec.ts` | IMPLEMENTED_AND_VERIFIED | — |
| 8 | Regional budget approval | `RegionalBudgetDashboard`, `RegionalRequestDetail` | `GET /budgets`, `POST /benefit-requests/:id/approve` | `Budget`, `BudgetReservation`, `BudgetLedger` | `phase3.e2e-spec.ts`, `phase3.spec.ts` | IMPLEMENTED_AND_VERIFIED | — |
| 9 | Procurement batching | `RegionalProcurementPortal` | `POST /procurement/batches` | `ProcurementBatch` | `phase4.spec.ts`, `phase4.e2e-spec.ts` | IMPLEMENTED_AND_VERIFIED | — |
| 10 | Purchase order & supplier receipt | `RegionalProcurementPortal`, `DistributorPortal` | `POST /procurement/pos/:id/confirm`, `POST /goods-receipts` | `PurchaseOrder`, `GoodsReceipt`, `SupplierInvoice` | `phase4.e2e-spec.ts` | IMPLEMENTED_AND_VERIFIED | Synthetic supplier |
| 11 | Distributor inventory | `DistributorPortal` | `GET /inventory/balances` | `InventoryBalance`, `InventoryMovement` | `phase4.e2e-spec.ts` | IMPLEMENTED_AND_VERIFIED | — |
| 12 | Dealer shipment & receipt | `DistributorPortal`, `DealerFulfilmentPortal` | `POST /shipments/:id/dispatch`, `POST /shipments/:id/receive` | `Shipment`, `ShipmentItem` | `phase4.spec.ts` | IMPLEMENTED_AND_VERIFIED | — |
| 13 | Verified mechanic equipment delivery | `DealerFulfilmentPortal`, `MechanicTrackingView` | `POST /handovers`, `POST /handovers/:id/confirm` | `EquipmentHandover` | `phase4.spec.ts` | IMPLEMENTED_AND_VERIFIED | — |
| 14 | Utilization review | `FieldAssessmentQueue`, `MechanicTrackingView` | `POST /utilization-reviews/:id/complete` | `UtilizationReview` | `phase4.e2e-spec.ts` | IMPLEMENTED_AND_VERIFIED | — |
| 15 | Influence ID & secure referral generation | `MechanicReferPortal` | `POST /referrals` | `Referral`, `ReferralEvent` | `phase5.e2e-spec.ts`, `phase8-golden-path.spec.ts` | IMPLEMENTED_AND_VERIFIED | QR SVG & underlying URL verified; image-pixel QR scan not automated |
| 16 | Customer public referral page | `PublicReferralPage` (`/r/:token`) | `GET /public/referrals/:token` | `Referral`, `DealerHub` | `phase5.spec.ts`, prod Nginx smoke test (`no-store`) | IMPLEMENTED_AND_VERIFIED | — |
| 17 | DealerBridge | `DealerAdvocacyPortal`, `PublicReferralPage` | `POST /public/referrals/:token/fulfilment-requests` | `FulfilmentRequest`, `DealerProductAvailability` | `phase5.e2e-spec.ts` | IMPLEMENTED_AND_VERIFIED | Haversine distance, no live road routing |
| 18 | Stocking workshop self-sale | `MechanicReferPortal` | `POST /tyre-purchases/self-sale` | `TyrePurchase` | `phase5.e2e-spec.ts` | IMPLEMENTED_AND_VERIFIED | — |
| 19 | Independent purchase verification | `AdminAdvocacyPortal` | `POST /tyre-purchases/:id/verify` | `PurchaseVerification` | `phase5.e2e-spec.ts` | IMPLEMENTED_AND_VERIFIED | — |
| 20 | Purchase reversal | `AdminAdvocacyPortal` | `POST /tyre-purchases/:id/reverse` | `PurchaseReversal`, `AdvocacyEvent` | `phase5.e2e-spec.ts` | IMPLEMENTED_AND_VERIFIED | — |
| 21 | Advocacy Record | `MechanicReferPortal` | `GET /workshops/:id/advocacy` | `AdvocacyEvent` | `phase5.spec.ts` | IMPLEMENTED_AND_VERIFIED | — |
| 22 | Operational analytics | `IntelligenceDashboard` | `GET /analytics/overview`, `/advocacy`, `/engagement` | `Workshop`, `Budget`, `AdvocacyEvent` | `phase6.e2e-spec.ts`, `phase7.e2e-spec.ts` | IMPLEMENTED_AND_VERIFIED | — |
| 23 | Controlled pilot impact measurement | `PilotImpactView` | `GET /pilots/:id/impact`, `POST /pilots/:id/observations` | `ProgramCohort`, `PilotObservation` | `analytics.spec.ts` (incl. unequal exposure & negative DiD), `phase6.e2e-spec.ts` | IMPLEMENTED_AND_VERIFIED | Synthetic pilot data |
| 24 | Financial feasibility simulation | `FinancialSimulatorView` | `POST /financial-scenarios/calculate`, `POST /financial-scenarios` | `FinancialScenario`, `FinancialScenarioVersion` | `analytics.spec.ts`, `phase6.e2e-spec.ts` | IMPLEMENTED_AND_VERIFIED | Sensitivity projection only |
| 25 | National GTM monitoring | `NationalGtmAndFraudView` | `GET /program-targets` | `ProgramTarget` | `phase6.e2e-spec.ts` | IMPLEMENTED_AND_VERIFIED | Planning target (`25k`/`500`) |
| 26 | Expansion readiness | `NationalGtmAndFraudView` | `GET /expansion-readiness` | Derived operational KPIs | `phase6.e2e-spec.ts` | PARTIALLY_IMPLEMENTED | 6-month retention gate reports `INSUFFICIENT_EVIDENCE` until 180-day cohort maturity exists |
| 27 | Automated risk detection | `AdminAdvocacyPortal` | `POST /tyre-purchases` | `PurchaseRiskFlag` | `phase5.e2e-spec.ts` | IMPLEMENTED_AND_VERIFIED | Rule-based indicators |
| 28 | Fraud case review | `NationalGtmAndFraudView` | `GET /fraud/cases`, `POST /fraud/cases/:id/review` | `FraudReviewCase`, `FraudReviewDecision` | `phase6.e2e-spec.ts`, `phase6.spec.ts` | IMPLEMENTED_AND_VERIFIED | — |
| 29 | Professional recognition | `RecognitionIdentityView`, `PublicIdentityPage` | `POST /recognition/issue`, `/revoke`, `GET /public/identity/:token` | `RecognitionAward`, `ProfessionalIdentityCard` | `phase7.e2e-spec.ts` (issue, duplicate block, revocation) | IMPLEMENTED_AND_VERIFIED | — |
| 30 | Learning & practical assessment | `LearningCenterView`, `FieldPracticalAssessmentView` | `POST /learning/modules/:id/quiz`, `POST /learning/practical-assessments` | `LearningModule`, `AssessmentAttempt`, `PracticalSkillAssessment` | `phase7.e2e-spec.ts`, `phase7.spec.ts` | IMPLEMENTED_AND_VERIFIED | — |
| 31 | Tyre Health Network | `TyreHealthView` | `POST /tyre-health/checks` | `TyreHealthCheck`, `TyreHealthObservation` | `phase7.e2e-spec.ts`, `phase7.spec.ts` | IMPLEMENTED_AND_VERIFIED | — |
| 32 | Mechanic Assist | `SupportCenterView` | `GET /knowledge/articles`, `POST /support/tickets` | `KnowledgeArticle`, `SupportTicket`, `SupportTicketMessage` | `phase7.e2e-spec.ts`, `phase7.spec.ts` | IMPLEMENTED_AND_VERIFIED | — |
| 33 | In-app notifications | `NotificationBell` | `GET /notifications`, `POST /notifications/:id/read` | `Notification`, `NotificationPreference` | `phase7.e2e-spec.ts` | IMPLEMENTED_AND_VERIFIED | — |
| 34 | Localization (EN/HI/MR) | `LanguageSwitcher`, `i18n/index.ts` | Localized DB columns | `LearningModule`, `KnowledgeArticle` | `phase7.spec.ts` | IMPLEMENTED_AND_VERIFIED | HI/MR technical strings need native-speaker review |
| 35 | PWA & offline drafts | `OfflineStatusBanner`, `sw.js`, `offlineDrafts.ts` | Idempotent `clientOperationId` endpoints | `TyreHealthCheck`, `SupportTicket` | `phase7.spec.ts`, prod Nginx smoke test | IMPLEMENTED_AND_VERIFIED | — |
