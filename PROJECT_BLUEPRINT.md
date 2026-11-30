# Eurogrip Udaan — Product & Engineering Blueprint

Version 1.0 | Competition prototype and pilot-ready design target | 30 November 2026

## 1. Product mandate and evidence boundaries

Eurogrip × Unstop Case Study 4 concerns a scalable, cost-effective advocacy ecosystem for independent two-wheeler mechanics and puncture shops in India. The supplied brief identifies lukewarm awareness, weak relative preference/recommendation and stocking, growing preference for tools/equipment over pure cash, growing interest in recognition/brand association, and meaningful recommendations from non-stockists. The GTM budget benchmark is 1.5–2% of relevant business-unit revenue, not company-wide revenue or an automatic program allocation.

Udaan is a proposed growth partnership, not a replacement for Eurogrip Connect/Eurostarz and not a generic points app. Our working design is based on the research and decisions in the conversation. No actual field interviews, supplier quotations, internal API contracts, approved product catalog, margins or live sales were obtained in the development planning stage. All demo records, prices, targets, personas, financial projections and cohort observations must be explicitly labelled synthetic or assumed. Do not invent evidence or claim official affiliation, accreditation, a live integration, verified product compatibility, or real-world ROI.

Primary differentiators: (1) Growth Passport, (2) Needs-to-Value (N2V) allocation under budget, (3) dealer-led Influence Network for both stocking and non-stocking workshops, (4) separate growth and advocacy records, (5) professional development and recurring brand-neutral tyre-care support, (6) operational and causal impact measurement. Basic access is voluntary and non-exclusive. No minimum purchases, sales quotas, referral cash payouts or rewards for declaring tyres unsafe. Essential benefits depend on legitimate need, not tyre sales. Recognition depends on individual competence, not sales.

## 2. Platform and stack

One responsive React/TypeScript/Vite PWA with role-specific layouts. Mechanic mobile-first; dealer/distributor/field/admin desktop-friendly; customer public, mobile-first and anonymous by default. Native app deferred; all clients can use the same APIs later. Use npm workspaces, one root lockfile, Node active LTS compatible with selected dependencies, NestJS REST backend, PostgreSQL, Prisma, Tailwind and shadcn/ui, React Router, TanStack Query, React Hook Form/Zod on frontend and Nest validation DTOs on backend, i18next (English/Hindi/Marathi), Recharts, QR library, Swagger/OpenAPI. Use PostGIS via reviewed SQL migrations and parameterized queries when needed; simple seeded dealer coordinates/proximity are sufficient for the first demo. Do not force unsupported ORM geography types. Redis/BullMQ and S3-compatible storage are staged additions; initial durable outbox can use PostgreSQL polling and seeded evidence metadata; actual file uploads require private storage, validation and access checks. Docker Compose local database; add services only when used. Vitest for web, Jest/Supertest for API, Playwright for flows. Verify dependency compatibility, pin resolved versions and document setup for Windows PowerShell.

### Architecture

Browser/PWA (five experiences + field role) → HTTPS/reverse proxy (production) → Nest API with identity, role and resource authorization → domain modules → PostgreSQL. Worker processes durable outbox → notification and analytics adapters. Private evidence storage behind authorized API. Eurogrip Connect/ERP, WhatsApp, OTP, product validation and logistics providers behind interfaces; use local demo implementations until authorized. No production credentials or external messaging in prototype.

```mermaid
flowchart LR
  M[Mechanic PWA] --> API[NestJS REST API]
  D[Dealer portal] --> API
  F[Field and distributor portals] --> API
  A[Regional and national admin] --> API
  C[Public referral page] --> API
  API --> Auth[Identity and scoped authorization]
  Auth --> Core[Workshop, passport, benefits, budgets, referrals, logistics, recognition]
  Core --> DB[(PostgreSQL + outbox)]
  Core --> Files[Private evidence adapter]
  DB --> Worker[Background worker]
  Worker --> Notify[Mock communication adapters]
  Worker --> Analytics[Operational and evaluation analytics]
  Core -. authorized future integration .-> ERP[Existing Eurogrip systems]
```

### Repository

```
eurogrip-udaan/
  AGENTS.md
  PROJECT_BLUEPRINT.md
  README.md
  package.json
  package-lock.json
  .env.example
  .gitignore
  docker-compose.yml
  apps/
    web/src/{app,features,components,layouts,lib,i18n}/
    api/src/{auth,workshops,passport,benefits,budgets,referrals,fulfilment,procurement,recognition,analytics,audit,notifications,fraud,common}/
    api/prisma/{schema.prisma,migrations,seed.ts}
    worker/                 # add when background processing is needed
  packages/shared/          # shared types, constants, business rules; no server secrets
  docs/{architecture,decisions,implementation-plan,progress,demo-script}.md
  tests/e2e/
```

One web app, one API, one database. Maintain domain module boundaries. Use explicit versioned endpoints `/api/v1`. Client UI is never a security boundary. Keep integration interfaces small, and avoid microservices/Kafka/Kubernetes for MVP.

## 3. Roles and access

- Mechanic: own workshop(s), passport, equipment requests, progress, referral generation, own advocacy; stocking mechanic can submit self-sale only if authorized seller.
- Dealer: assigned workshops, verification, stock confirmation, purchase submission, equipment handover. Cannot independently approve own disputed sales or regional budgets.
- Field representative: assigned territory, onboarding/assessment/verification; cannot approve own financial request.
- Distributor: assigned region, aggregated approved demand, stock, shipment/handover, exceptions; no unrelated mechanic data.
- Regional admin: authorized region only; approves requests within limits, monitors dealer clusters, reviews exceptions within assigned permission.
- National admin: budgets, policy/catalog, national analytics, audit oversight. Privileged fraud review separated from sale submitter; support explicit reviewer permission. Customer: public token view, eligible dealer options, optional feedback; no mandatory account, no private workshop details.

Model `User`, `RoleAssignment(scopeType, scopeId)`, `Workshop`, `WorkshopMember`, `DealerHub`, `Region`, `Distributor`. Verify actor role AND resource ownership/territory at the server on every sensitive endpoint. Do not trust actor IDs, prices, roles or scopes sent from the client. Demo auth uses explicitly seeded accounts and local-only demo OTP or passwords; production adapters not implemented; refuse demo auth mode in production. Use securely hashed passwords if passwords are used; rate-limit authentication, safe cookies/session expiry, CSRF controls if cookie-authenticated and necessary, and restrict CORS. Admin MFA required for live deployment. No hardcoded bypass or public role-switch endpoint.

## 4. Screen and journey inventory

| Experience | Screens |
|---|---|
| Public | Landing page (clearly student concept), language selector, login, anonymous customer referral lookup, dealer information, optional feedback |
| Mechanic | Home, Growth Passport, equipment assessment, tool catalog, request and status, referral creation/history, advocacy record, skill milestones, support, settings |
| Dealer | Cluster dashboard, workshop onboarding/verification, workshop list, stock requests, stock confirmation, referral lookup, sale evidence, benefit handovers, exceptions |
| Field | Assigned workshops, assessment form, verification, review tasks |
| Distributor | Procurement batches, purchase order summary, stock receipts, dealer allocations, shipments and exception list |
| Regional admin | Regional dashboard, request review/scoring, budget availability, dealer performance, verification/fraud queue, cohort reports |
| National admin | Overview, regions, users/roles, catalog and policy, budgets/ledger, national analytics, procurement overview, audits, evaluation assumptions |

Core navigation mechanic: Home, Tools, Refer, Growth, Help. No dense charts or enterprise tables on phone. Dealer/admin use side nav, breadcrumbs, search/filter, pagination, and accessible tables. All actions need loading, empty, error, success, confirmation and permission states. Brand-inspired design: white/off-white, charcoal text, restrained energetic accent (choose one consistent accessible palette; prototype not official branding), clean typography (system or licensed fonts), 44px touch targets, visible focus, keyboard support, AA contrast, translated essential tasks. Do not use stock photographs as evidence of field research. No random fake metrics outside labelled seed/demo mode. Do not copy actual trademarks/logos from unauthorized assets; use text identity and clearly mark academic prototype.

## 5. Data model and invariants

Use UUIDs, UTC timestamps, exact integer paise or Decimal for currency; serialize monetary values safely (integer string if BigInt). Normalize and constrain user phone/email. Track workshop rather than individual mechanic for enrolment, budget and attribution; skill credentials tied to assessed individual and workshop affiliation if applicable. One user may join multiple workshops if authorized; duplicate shops flagged, not automatically rejected by proximity alone. Store historical stocking status/cluster assignment. Define explicit status enums, timestamps and immutable audit entries.

| Domain | Entities |
|---|---|
| Identity/territory | User, RoleAssignment, Session, Region, Distributor, DealerHub, Workshop, WorkshopMember, WorkshopVerification, Consent |
| Growth | GrowthPassport (unique workshop), WorkshopAssessment, EquipmentItem, WorkshopEquipment, SkillAssessment, RecognitionCredential |
| Benefits | BenefitCatalogItem (price version), BenefitRequest, NeedAssessment (rule version & evidence), BenefitAllocation, UtilizationReview |
| Budget | Budget (scope/year/category), BudgetLedger (immutable events), BudgetReservation, Approval |
| Logistics | Supplier, ProcurementBatch, PurchaseOrder, OrderLine, InventoryMovement, Shipment, Delivery/Handover |
| Advocacy | Referral (hashed token), FulfilmentRequest, Seller, Purchase, PurchaseItem, Verification, AdvocacyEvent, Reversal |
| Evaluation | ProgramCohort, ClusterAssignment, ExposurePeriod, SurveyObservation, SalesObservation, ScenarioAssumption |
| Operations | AuditLog, IdempotencyRecord, OutboxEvent, Notification, FraudFlag, SupportTicket |

Important constraints: unique growth passport per workshop; unique token hash; one credited purchase per referral in MVP (one purchase may contain multiple eligible tyres); unique normalized invoice key scoped to seller and financial year or authoritative issuer ID, item IDs when reliable; do not assume tyre serials are globally unique unless authorized data supports that. Authorized stocking self-sale needs seller/workshop relation, not an artificial dealer assignment. Purchase returns support explicit audited reversal (whole purchase for MVP; partial item returns future). A permanent Influence ID is not a redeemable token. Event idempotency and DB uniqueness protect against retries; request idempotency scoped to actor/operation plus payload hash, reject same key with changed payload. Use append-only business ledger and audit history; no silent deletes. Public referral payload must not expose contact, invoices or financial data.

## 6. Core domain workflows

### 6.1 Onboarding and Growth Passport

Dealer/field/eligible self-signup creates pending workshop → verification by assigned authorized staff → create unique passport and Influence ID in a transaction → assessment (stocking, services, tools, condition, missing needs, language) → support plan → periodic review. Track duplicate candidates and verification status. No purchase prerequisite. Baseline fields separate from subsequent observed data.

### 6.2 Needs-to-Value and budget

Inputs 1–5: need 35%, utilization 25%, business impact 20%, cost effectiveness 15%, prior utilization 5% (neutral 3 for no history). Score `(35*N+25*U+20*B+15*C+5*H)/5` (20–100 scale). Validate input, version rubric, store breakdown/assessor/evidence. 80+ high; 60–<80 standard; <60 lower; priority is advice, not automatic approval. Define rubric anchors: 1 minimal evidence/low impact, 3 moderate, 5 high verified need/frequency/impact or value. Require documented reasons for override. Compare needs in regional batches, offer alternatives, enforce annual per-workshop limits, no support tied to sales. Pricing server-side from catalog/version and approved quantity, no client price overrides. Approved request → budget reservation → procurement commitment → actual expense, or release/adjustment. Available = allocated − reserved − committed − spent, mutually exclusive stages; totals nonnegative. On approval transaction lock budget and relevant workshop cap/request in consistent order, recheck request/permissions/balance, insert allocation and ledger/audit/outbox atomically; unique allocation key; idempotency. If central/regional budgets are hierarchical, only available parent allocation can be transferred, and consolidated figures must not count transfers as spend. Cancellation releases eligible reservations; reconcile actual costs via explicit delta and reapproval if insufficient. Avoid deleting ledger events.

Statuses: DRAFT → SUBMITTED → UNDER_REVIEW → APPROVED/WAITLISTED/REJECTED → ORDERED → IN_TRANSIT → AT_DEALER → DELIVERED → UTILIZATION_REVIEWED. Also cancellation/release where permissible. Explicit transition guards; approval alone is not delivery.

### 6.3 Procurement and physical delivery

Aggregate approved allocations by region/SKU/cycle; create batch/order; distributor confirms receipts and movement; assign dealer shipment; dealer records handover; mechanic confirms or assisted acknowledgement with audit trail; update passport on confirmed delivery. Track defective/missing items. Initial catalog: gauge allowance ₹450, repair kit ₹500, lever ₹700, tread gauge ₹800, T-shirt ₹240, banner ₹250 (planning allowances from public price benchmarks, not formal landed quotations; professional suitability must be validated). Expensive machinery/shared ToolBank optional, no universal distribution. Do not promise stock availability or grant benefit merely because an image was uploaded. Seed inventory and prices with visible DEMO markers.

### 6.4 Referral and purchase

Non-stocking: verified mechanic creates unique high-entropy token (e.g., 128-bit random; hash at rest, configurable 14-day validity); share QR/link/physical slip; dealer verifies token and confirms appropriate SKU availability; customer chooses voluntarily; dealer submits invoice, eligible product and quantity; review checks seller scope, duplicate invoice/token, evidence and catalog; independent authorized verification writes purchase/advocacy atomically. Single redemption; pending verification can reserve the token until resolved, timeout rules explicit. No personal customer info required. QR must encode working public URL for configured demo base URL; localhost QR for same machine only, use approved deployed/LAN URL for phone. Mask token in logs; public endpoint rate limited and limited fields. Stocking: authorized seller workshop submits self-sale, linked to its own workshop with independent review and reconciliation. No compulsory referral for self-sale. Reversal corrects advocacy and reports. Verified attributed purchase is not an incremental sale. Dealer availability is timestamped confirmation, not live stock feed. Approved fitment catalog only; if data absent show no compatibility claim. Keep neutral tyre safety decisions; never reward safety diagnosis or forced replacement.

### 6.5 Engagement and recognition

Growth record covers needs, benefit use, skills, support. Advocacy record covers referrals and attributed purchases. Separate records and policy rules. Skills: Partner = verified workshop orientation; Skilled/Expert = assessed competencies, not sales. Credentials for people, optional shop affiliation; not accredited unless evidence. Support requests route to authorized human or approved info. Tyre-health checklist brand-neutral; no automated safety certification. AI, ToolLease, ToolBank bookings, nationwide customer discovery and complex campaigns deferred unless validated.

### 6.6 Analytics and finance

Separate actual recorded operational data, planning targets and simulated evaluation. Compute totals on server from persisted data, not hardcoded cards. Metrics: verified enrolled workshops; meaningful active in defined window (qualifying support/training/referral or assisted evidence); 90/180-day cohort retention; tool utilization among reviewed delivered tools (report denominator and missing reviews); valid dealer requests fulfilled; verified purchase count and tyre units separately; non-stocking attribution; budget available/reserved/committed/spent; pending and flagged counts. Operational analytics exclude reversals and respect scope. Recommendation share = recommendations / eligible opportunities via survey, not just referral counts. Evaluation needs baseline/control cluster observations; difference-in-differences using normalized outcomes, appropriate comparison and uncertainty; demo only until real data. Track participant exposure by months/cohorts; do not count year-end enrolments as full-year active. ROI = (incremental units × manufacturer contribution − program cost)/program cost; no retail MRP as manufacturer profit. Seed scenario: 10k enrolled, 70% active, ₹1.40 Cr full-year cost, ₹200 contribution, 10 incremental units per active annually → break-even in full-exposure scenario only. Year-end goals 1k/10k/25k, 20/200/500 hubs, costs ₹23L/₹140L/₹305L, total ₹4.68Cr; gradual linear onboarding stress case ~−26.7% cumulative ROI vs full-exposure ~11.6%. Scenario assumptions are not results or approved budgets. Do not implement expensive AI forecasting for MVP.

## 7. API contract (representative)

| Method/path (prefix /api/v1) | Purpose |
|---|---|
| POST /auth/login or /auth/otp/request, /verify; GET /users/me | Auth and actor |
| POST /workshops; GET /workshops; GET /workshops/:id; POST /workshops/:id/verify | Scoped onboarding |
| GET /workshops/:id/passport; POST /workshops/:id/assessments | Growth |
| GET /benefits/catalog; POST /benefit-requests; GET /benefit-requests/:id | Tool request |
| POST /benefit-requests/:id/review; /approve; /reject; /cancel | Review, atomic budget |
| GET /budgets; GET /budgets/:id/ledger | Scoped financial view |
| POST /procurement/batches; POST /shipments; POST /deliveries/:id/confirm | Logistics |
| POST /referrals; GET /public/referrals/:token; GET /dealers/nearby | Token and discovery |
| POST /fulfilment-requests; POST /fulfilment-requests/:id/confirm | Stock response |
| POST /purchases; POST /purchases/:id/verify; /reverse | Sale, independent review |
| GET /workshops/:id/advocacy; GET /analytics/overview; GET /analytics/impact | Reporting |
| GET /fraud/review-queue; POST /fraud/:id/resolve | Human review |

Define request/response DTOs, pagination and error format in OpenAPI. Use HTTP 400 invalid input, 401 unauthenticated, 403 forbidden (404 where necessary to avoid resource leaks), 409 conflicts (duplicate, budget race or invalid transition), 429 rate limits. No raw DB errors in API responses. Validate all input, file types and sizes, parameterize queries. Auth tokens are never persisted in browser local storage if secure cookie sessions are feasible. Sensitive responses and referral pages should not be service-worker cached. Store offline drafts minimally in IndexedDB, clear on logout; approvals/verification require server and internet.

## 8. Phase-by-phase implementation plan and acceptance gates

Phases are sequential; each requires runnable code, tests, updated docs and review. Do not report success without executing commands. If blocked, report exact blocker and actual test status. No destructive command, secret upload, external integration, spend or public deployment without approval. Do not alter prior working functionality without explaining why. Use feature branches or checkpoints; user approves commits/pushes.

| Phase | Build scope | Acceptance gate |
|---|---|---|
| 0 — Planning | Inspect workspace, prerequisites, architecture decisions, schema sketch, route matrix, task order, risks | Plan reviewed by user; no application code yet |
| 1 — Foundation | npm workspaces, web/API shell, Docker PostgreSQL, Prisma migration/seed, scoped demo auth, role layouts, README, CI skeleton | Clean setup, health DB check, seeded logins, unauthorized access denied, lint/typecheck/build/tests pass |
| 2 — Workshop & passport | Dealer/field onboarding, verification, stocking classification, mechanic view, assessment, unique ID, audit | New non-stockist persisted, verification restricted, mechanic sees own passport only; reload persists |
| 3 — Benefits & budget | Catalog, assessment/scoring, review queue, approval/rejection, reservation/ledger, limits, request status | Correct score, concurrent over-budget approval cannot both succeed, duplicate approval safe, scope respected, ledger reconciles |
| 4 — Procurement & handover | Regional batching, order, distributor shipment, dealer handover, acknowledgement, passport update, utilization | Invalid transitions blocked, inventory nonnegative, delivery changes passport only once, budget transition/release verified |
| 5 — Advocacy & fulfilment | Token/QR, public customer view, nearby eligible dealers, confirmed availability, purchase submission, independent verification, self-sale and reversal | Real link, single redemption under race/retry, duplicate invoice blocked, unauthorized seller denied, returns update units, no forced login for customer |
| 6 — Analytics & safeguards | Admin/region/cluster reports, filters, fraud queue, audit, scenario calculator, cohort evaluation demo | Database totals reconcile, reversed sales excluded, scope filters enforced, synthetic metrics labelled, verified ≠ incremental |
| 7 — UX/PWA & localization | Responsive polish, EN/HI/MR core flows, offline drafts, installable manifest/service worker, accessible UI, help/recognition | Browser tests mobile and desktop, offline drafts retry idempotently, no sensitive cache, translations checked, keyboard/accessibility review |
| 8 — Release/demo | E2E, concurrency/security tests, seeded reset script, docs, demo script, optional authorized deployment | End-to-end demo passes on clean database; report actual test counts and limitations; no real external providers unless approved |

Suggested MVP cut if time is short: phases 1–3, minimal handover in 4, phases 5–6 and responsive UI; defer complex distributor inventory, advanced PWA sync, recognition assessments, notifications and AI. Never defer core authorization or budget/referral integrity. This is a functional competition prototype, not a production-readiness claim.

## 9. Golden demo and test data

Create deterministic demo seed (fictional data) with region Maharashtra and a second region for permission testing, Pune cluster and one other cluster, 2 dealers, 1 distributor, a field rep, national/regional admins, stocking and non-stocking workshops, a small catalog, and an illustrative budget ₹5,000 for demo. Use synthetic account identifiers; no real people's personal details. Show scenario label and demo-only credentials in local README, not live. Add a repeatable dev-only seed reset guarded against production.

Golden path: sign in dealer → onboard a non-stocking mechanic without purchases → verify → mechanic sees Growth Passport → requests ₹750 example tool (use a matching seeded catalog price) → assessor enters 5,5,4,4,3 (91/100) → regional admin approves ₹750 and balance reduces from ₹5,000 to ₹4,250 → distributor/ dealer deliver → mechanic acknowledges → passport updates → mechanic creates referral → customer views it anonymously → dealer confirms stock and submits one eligible tyre sale → independent reviewer verifies → mechanic advocacy increments and admin totals update → try duplicate submission and see 409; try cross-territory access and see denied. Add stocking self-sale, cancellation and reversal paths.

Tests: scoring boundaries and invalid inputs; first-time neutral history; approval concurrency with actual PostgreSQL (two requests for ₹3,000 against ₹5,000); same idempotency key with different body fails; two redemption requests race; seller invoice duplicate; invalid token/expired token; unauthorized scope; invalid status transitions; return reversal; database persistence after refresh; separate growth vs advocacy; no budget overspend; accessible mobile UI; offline draft resubmission; no secrets in frontend build. Verify actual results with CLI and browser screenshots where available.

## 10. Non-functional requirements and release boundaries

Pilot local deployment: target 25k enrolled by year 3 is a planning target, not actual load. Load test later; target 100 RPS peak initially and P95 <500 ms common endpoints only after measurement. Production requires monitored hosting, backups/restore tests, MFA for admin, secrets management, TLS, privacy/retention policy, secure evidence uploads, security review and provider credentials. Target 99.9% availability is not a guarantee. No real personal data in demo. Never let client decide roles, approval prices, financial balance or sale validity. All sensitive state transitions audited. Use no public deployment until explicitly approved.

## 11. Product delivery and docs

Maintain `docs/progress.md`: phase, files changed, migration, commands executed, test results, known bugs, next dependency, deviations and rationale. `README.md`: prerequisites, environment variables, startup, ports, seed accounts, test commands, troubleshooting. `docs/decisions.md`: architecture decisions and deferred features. `docs/demo-script.md`: repeatable golden journey. `docs/implementation-plan.md`: phase-by-phase tasks with dependencies and acceptance tests. Use screenshots or recordings from actual browser run, not mock evidence. Final handover includes repository, local instructions, test results, demo data reset, limitation disclosure, and deployment steps if approved.

## 12. Scope decision log

Web/PWA rather than native; modular monolith rather than microservices; deterministic N2V instead of ML; one role-aware frontend; demo auth and integrations rather than live provider credentials; no separate customer app; optional ToolBank/AI/finance deferred. These are proposed implementation choices made for affordability and speed, not official Eurogrip requirements. Primary field evidence, bulk quotes, approved budget, real product fitment data and internal APIs must be validated independently before live use.
