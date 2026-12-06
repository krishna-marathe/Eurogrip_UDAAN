# EUROGRIP UDAAN

**Mechanic Growth & Advocacy Ecosystem**

*Empower Mechanics. Earn Advocacy. Measure Impact.*

> **Student Competition Prototype Notice (Eurogrip × Unstop Case Study 4):**
> Eurogrip Udaan is a student competition prototype built with synthetic demonstration data. It is **not** an officially deployed Eurogrip product, does not claim Eurogrip corporate endorsement or live ERP integration, and does not represent measured commercial sales.

**Live Hosted Demo:** https://eurogrip-udaan-pl38.vercel.app  
**Release Docs:** [Hosted Acceptance Report](docs/hosted-acceptance-report.md) · [Competition Demo Guide](docs/competition-demo-guide.md) · [Final Release Summary](docs/final-release-summary.md)

---

### 1. Project Overview

Eurogrip Udaan is a full-stack, database-driven mechanic business-development and advocacy platform designed for India's domestic two-wheeler tyre aftermarket. Rather than treating mechanics as transactional cashback recipients, Udaan establishes a structured workshop partnership connecting independent two-wheeler mechanics, roadside puncture shops, authorized Dealer Hubs, distributors, and Eurogrip field/regional teams.

### 2. Problem Statement

Research into India's domestic two-wheeler replacement tyre market highlights six structural barriers:
- **Weak mechanic brand preference** in highly price-competitive commuter segments.
- **Fragmented mechanic networks** across urban, semi-urban, and highway clusters.
- **Exclusion of non-stocking mechanics** (roadside puncture shops that influence tyre replacements without holding tyre inventory).
- **Preference for functional support over cash incentives**, where durable workshop tools improve daily productivity more reliably than small rebates.
- **Growing importance of professional recognition** and verifiable workshop identity.
- **Difficulty measuring sustainable advocacy** without conflating referral activity, equipment support, and true incremental sales.

### 3. Proposed Solution

Udaan operationalizes five interconnected pillars:
1. **Equip** — Needs-based functional tool support (pressure gauges, tubeless puncture kits, tyre levers, tread depth gauges) allocated via transparent rubrics rather than sales quotas.
2. **Recognize** — Non-sales professional recognition (`Partner`, `Skilled`, `Expert`) backed by server-graded learning and authorized practical competency rubrics.
3. **Connect** — **DealerBridge** links both stocking and non-stocking workshops to nearby participating Dealer Hubs via single-use customer referral QRs.
4. **Engage** — Recurring non-transactional value through the Learning Center, brand-neutral Tyre Health Network, Mechanic Assist support desk, and in-app notifications.
5. **Measure** — Real PostgreSQL operational analytics, Difference-in-Differences (DiD) pilot evaluation, 10,000-workshop financial scenario modeling, and rule-based fraud governance.

### 4. Core Innovations

- **Personalized Growth Passport**: Permanent `Influence ID` (`UDN-<REGION>-<CLUSTER>-<SEQ>`), verified workshop profile, equipment inventory, and competency milestones.
- **Needs-to-Value (N2V) Engine**: Deterministic `0–100` scoring (`Need 35% + Utilization 25% + Business Impact 20% + Cost-Effectiveness 10% + Prior History 10%`).
- **Separate Growth & Advocacy Records**: Equipment eligibility and recognition never depend on tyre sales volume or referral counts.
- **Transaction-Safe Budget Management**: PostgreSQL row-level locking (`Available = Allocated - Reserved - Committed - Spent`), annual workshop caps, and append-only `BudgetLedger`.
- **Collective Procurement**: Regional batching into Purchase Orders (`PO`), supplier goods receipts, and invoice reconciliation.
- **Verified Equipment Delivery**: Distributor inventory tracking, dealer shipments, dual-party handover acknowledgement, and utilization reviews.
- **DealerBridge**: Anonymous public `/r/:token` referral page with participating Dealer Hub proximity and availability confirmation.
- **Secure Referral QR Codes**: 128-bit cryptographic tokens stored as `SHA-256` hashes with 14-day expiry, single redemption, and `no-store` / `no-referrer` headers.
- **Stocking & Non-Stocking Advocacy Pathways**: Independent purchase verification and full reversal accounting (`Verified - Reversals = Net Attributed Units`).
- **Competency-Based Recognition**: Versioned `REC-v1.0` policy with printable Identity Cards and scoped `/identity/:token` verification.
- **Learning Center**: 8 localized EN/HI/MR modules with server-side quiz grading and authorized field practical rubrics.
- **Tyre Health Network**: Brand-neutral inspection log (`OBSERVED` / `NOT_OBSERVED` / `UNCERTAIN`) that never auto-generates referrals or sales credits.
- **Mechanic Assist**: Searchable Knowledge Base and scoped Support Tickets (`OPEN → IN_PROGRESS → RESOLVED → CLOSED`).
- **Intelligence Center**: Scoped operational KPIs, DiD pilot evaluation, financial simulator, 12-state GTM targets, and Fraud Control Center.
- **Multilingual PWA**: English (`en`), Hindi (`hi`), and Marathi (`mr`) UI with an allowlisted service worker and user-scoped IndexedDB offline drafts.

### 5. Application Screenshots

| Public Landing Page | Mechanic Mobile Dashboard | Growth Passport | Needs-to-Value Assessment |
|---|---|---|---|
| ![Public Landing Page](docs/screenshots/01-landing-page.png) | ![Mechanic Mobile Dashboard](docs/screenshots/02-mechanic-mobile-home.png) | ![Growth Passport](docs/screenshots/03-growth-passport.png) | ![Needs-to-Value Assessment](docs/screenshots/06-n2v-assessment.png) |

| Referral QR Experience | Dealer Handover Dashboard | National Intelligence Center | Financial Simulator |
|---|---|---|---|
| ![Referral QR Experience](docs/screenshots/16-referral-qr.png) | ![Dealer Handover Dashboard](docs/screenshots/10-dealer-handover.png) | ![National Intelligence Center](docs/screenshots/21-national-intelligence.png) | ![Financial Simulator](docs/screenshots/23-financial-simulator.png) |

### 6. Stakeholder Portals

| Stakeholder | Portal Route | Principal Responsibilities & Implemented Capabilities |
|---|---|---|
| **Mechanic** | `/m/*` | Mobile-first Growth Passport, tool catalog & requests, equipment tracking, Learning Center, Tyre Health, Support tickets, Referral QR generation, and Identity Card. |
| **Dealer** | `/dealer/*` | Cluster workshop onboarding & verification, equipment handover, DealerBridge availability confirmation, incoming referral redemption & purchase evidence submission. |
| **Distributor** | `/distributor/*` | Purchase order goods receipts, quarantine vs accepted stock balances, and shipment dispatch to Dealer Hubs. |
| **Field Representative** | `/field/*` | Physical workshop verification, Needs-to-Value rubric assessments, utilization reviews, and practical competency assessments. |
| **Regional Administrator** | `/regional/*` | Atomic budget approval, collective procurement batching & POs, independent purchase verification/reversals, support resolution, and region-scoped analytics/fraud review. |
| **National Administrator** | `/admin/*` | National budget governance, Intelligence Center (DiD Pilot Impact, Financial Simulator, 12-state GTM targets, Expansion Readiness gates, Fraud Control Center), and CSV exports. |
| **Public Customer** | `/r/:token`, `/identity/:token` | Unauthenticated lookup of workshop referral details, nearby participating Dealer Hubs, and public workshop Identity Card verification (no login required). |

### 7. End-to-End Business Workflow

```mermaid
flowchart LR
  A[Workshop Onboarding & Verification] --> B[Growth Passport & Influence ID]
  B --> C[Needs Assessment & ₹750 Support Request]
  C --> D[Field N2V Rubric Assessment]
  D --> E[Regional Budget Approval]
  E --> F[Collective Procurement & Distributor Receipt]
  F --> G[Dealer Shipment & Mechanic Handover]
  G --> H[Utilization Review & Learning / Recognition]

  B -. Separate Non-Sales Path .-> I[Voluntary Customer Referral QR]
  I --> J[Public /r/:token & DealerBridge]
  J --> K[Independent Purchase Verification / Reversal]
  K --> L[Advocacy Record & Intelligence Center]
```

### 8. System Architecture

```mermaid
flowchart TB
  subgraph Client["Frontend (React 18 + Vite + Tailwind + PWA)"]
    UI[Role-Based Portals & Recharts]
    SW[Allowlisted Service Worker + IndexedDB Drafts]
  end

  subgraph Proxy["Production Reverse Proxy (Nginx)"]
    NGX[SPA Fallback + /api/v1 Proxy + no-store on /r/ & /identity/]
  end

  subgraph API["Backend (NestJS 11 Modular Monolith)"]
    AUTH[HttpOnly Cookie Auth, CSRF & ScopeService]
    MODS[Workshops, Passport, Benefits, Budgets, Procurement, Logistics, Advocacy, Intelligence, Learning, Recognition, TyreHealth, Support]
    SHARED["@udaan/shared (N2V, DiD & Financial Engines)"]
  end

  DB[(PostgreSQL 16 + Prisma ORM)]

  Client --> Proxy --> API --> DB
  MODS --> SHARED
```

### 9. Technology Stack

- **Monorepo**: `npm` workspaces (`>=10.0.0`), Node.js `>=22.0.0`, TypeScript `5.8.x`
- **Frontend (`@udaan/web`)**: React `18.3`, Vite `7.3`, Tailwind CSS, TanStack React Query `5.69`, React Router `7.4`, Recharts `3.11`, `i18next` `24.2` (`en`/`hi`/`mr`), `lucide-react`, `qrcode.react`
- **Backend (`@udaan/api`)**: NestJS `11.0`, Prisma ORM `6.19`, PostgreSQL `16`, `bcryptjs`, `jsonwebtoken`, `helmet`, `class-validator`
- **Testing & Ops**: Vitest `3.2`, Jest, Supertest, Playwright `1.65`, Docker & Docker Compose, GitHub Actions

### 10. Project Structure

```text
EUROGRIP UDAAN/
├── apps/
│   ├── api/                 # NestJS modular monolith, Prisma schema/migrations, seeds, e2e tests, Dockerfile
│   └── web/                 # React + Vite PWA, role portals, i18n, sw.js, nginx.conf, Dockerfile
├── packages/
│   └── shared/              # Shared TypeScript enums, N2V scoring, DiD & financial engines
├── tests/
│   └── e2e/                 # Playwright browser E2E suites (phase2-phase8) & isolated global-setup
├── scripts/
│   └── perf-bench.mjs       # Local HTTP throughput & latency benchmark script
├── docs/                    # Architecture, traceability, security, performance, screenshots & runbooks
├── docker-compose.yml       # Local PostgreSQL 16 service (port 55432)
├── docker-compose.prod.yml  # Production multi-container template (Postgres + API + Nginx Web)
└── playwright.config.ts     # Isolated browser test harness (udaan_browser_test on ports 4100/5174)
```

### 11. Financial Feasibility *(Illustrative Planning Assumptions)*

The figures below are **research-based scenario assumptions** in the Financial Simulator—**not** achieved business results or audited Eurogrip disclosures:
- **Year 1 / Year 2 / Year 3 Targets**: `1,000` → `10,000` → `25,000` workshops across `500` dealer hubs.
- **Three-Year Planned Expenditure**: `₹4.68 crore` (`₹23L + ₹140L + ₹305L`).
- **Illustrative Annual Budget Ceiling**: `₹3.50 crore` (`₹1,000 Cr × 1.75% GTM × 20% Udaan share`), supporting `29,090` theoretical workshops at `₹30L` fixed + `₹1,100` variable cost/workshop.
- **10,000-Workshop Mature Scenario**: `₹1.40 crore` annual cost; `70,000` incremental tyres required for break-even at `₹200` contribution/tyre.
- **3-Year Cumulative Modelled ROI**: `~+11.6%` (full-exposure scenario) vs `~-26.7%` (gradual-onboarding stress scenario).
- **Attribution Disclaimer**: Verified purchase attribution (`TyrePurchase` / `AdvocacyEvent`) does **not** prove incremental sales; impact evaluation uses controlled Difference-in-Differences ([docs/financial-model.md](docs/financial-model.md)).

### 12. Getting Started

**Prerequisites:** Node.js `>=22.0.0`, npm `>=10.0.0`, Docker Desktop.

```powershell
# 1. Clone and install dependencies
git clone https://github.com/krishna-marathe/Eurogrip_UDAAN.git
cd Eurogrip_UDAAN
npm ci

# 2. Configure local environment (copy placeholders; keep DEMO_AUTH_ENABLED=true only locally)
Copy-Item .env.example .env

# 3. Start PostgreSQL 16 (port 55432), apply forward migrations, and seed synthetic demo data
docker compose up -d
npx prisma migrate deploy --schema=apps/api/prisma/schema.prisma
npm run db:seed

# 4. Launch Backend API (http://localhost:4000) and Frontend Web (http://localhost:5173)
npm run dev:api
npm run dev:web
```

### 13. Docker Deployment

Production containerization is provided via [apps/api/Dockerfile](apps/api/Dockerfile), [apps/web/Dockerfile](apps/web/Dockerfile), [apps/web/nginx.conf](apps/web/nginx.conf), and [docker-compose.prod.yml](docker-compose.prod.yml). Set strong values for `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `DATABASE_URL`, `JWT_SECRET` (32+ chars), `CORS_ORIGIN`, and `PUBLIC_BASE_URL` (never embed real secrets or run destructive resets):

```powershell
docker compose -f docker-compose.prod.yml up -d --build
docker compose -f docker-compose.prod.yml exec api npx prisma migrate deploy --schema=apps/api/prisma/schema.prisma
# Verify health at http://localhost/api/v1/health; tear down cleanly with:
docker compose -f docker-compose.prod.yml down
```

### 14. Testing and Verification

All automated suites run against isolated test databases (`udaan_test` and `udaan_browser_test`), leaving `udaan_dev` untouched:
- **ESLint, TypeScript & Builds**: `npm run lint`, `npm run typecheck`, `npm run build` — **Passed**.
- **Unit Tests (`npm run test`)**: **15/15 passed** (`@udaan/shared` 11/11, `@udaan/api` 3/3, `@udaan/web` 1/1).
- **PostgreSQL Integration Tests (`npm run test:e2e --workspace=@udaan/api`)**: **9/9 passed across 6 suites** (`udaan_test`).
- **Playwright Browser E2E (`npm run test:e2e:browser`)**: **7/7 suites passed** (`phase2`–`phase8` on `udaan_browser_test`, ports `4100`/`5174`).
- **Production Docker Smoke Test**: **Passed** (`HEALTH=200`, `WEB=200`, `MANIFEST=200`, `SW=200`, `REF=200` with `no-store`/`no-referrer`, `DOCS=404`, `DEMO=401`).
- **Database Backup & Restore**: `pg_dump -Fc` → `pg_restore` into temporary `udaan_backup_verify` — **Passed**.

See [docs/final-test-report.md](docs/final-test-report.md).

### 15. Performance Benchmarks

Measured locally using [scripts/perf-bench.mjs](scripts/perf-bench.mjs) against an isolated `@udaan/api` production build on `udaan_browser_test` (synthetic dataset):
- **Sustained Local Stage**: `1,000` requests, concurrency `20`, throughput **`334.4 req/s`**, P95 latency **`85.26 ms`**, error rate **`0%`**.
- *Disclaimer:* This is a short-duration local benchmark on a small synthetic dataset and does **not** prove national-scale production capacity ([docs/performance-report.md](docs/performance-report.md)).

### 16. Security and Known Limitations

- **Implemented Controls**: Role + territory + resource ownership checks (`ScopeService`), `HttpOnly` + `SameSite=Lax` + `Secure` (prod) cookies, `OriginCsrfMiddleware`, per-IP login & public endpoint rate limiting, transaction-safe budget locking, 128-bit hashed referral tokens, independent purchase verification, isolated test DB reset guards (`seed-guard.ts`), and disabled production Swagger `/api/docs`.
- **Residual Dependency Advisories (`npm audit --omit=dev`)**: **0 critical**, **5 high** (`zod@3.25.76` client-side only; `prisma@6.19.3` / `@prisma/config` / `deepmerge-ts` / `effect` CLI-only), **1 moderate** (`i18next@24.2.3` static local bundles only). See [docs/security-review.md](docs/security-review.md) for advisories and compensating controls.
- **Known Limitations**: Synthetic demo records only; no live Eurogrip ERP, payment, or WhatsApp integration; HI/MR technical strings require native-speaker review; QR image-pixel decoding not independently automated; expansion readiness 6-month retention gate awaits 180-day cohort maturity; external cloud hosting not yet performed ([docs/known-limitations.md](docs/known-limitations.md)).

### 17. Documentation Index

- [Architecture](docs/architecture.md) · [Decisions](docs/decisions.md) · [Progress](docs/progress.md)
- [Account Registration](docs/account-registration.md) · [Authentication Security](docs/authentication-security.md) · [Stakeholder Onboarding](docs/stakeholder-onboarding.md) · [Phase 10 Acceptance](docs/phase10-acceptance-report.md)
- [Requirements Traceability](docs/requirements-traceability.md) · [Final Test Report](docs/final-test-report.md) · [Release Summary](docs/release-summary.md)
- [Financial Model](docs/financial-model.md) · [Impact Measurement](docs/impact-measurement.md) · [Analytics Metrics](docs/analytics-metrics.md) · [Fraud Rules](docs/fraud-rules.md)
- [Recognition Policy](docs/recognition-policy.md) · [Localization](docs/localization.md) · [PWA & Offline](docs/pwa-offline.md) · [UI Design System](docs/ui-design-system.md)
- [Security Review](docs/security-review.md) · [Performance Report](docs/performance-report.md) · [Deployment Guide](docs/deployment-guide.md) · [Backup & Recovery](docs/backup-and-recovery.md)
- [Demo Script](docs/demo-script.md) · [Demo Accounts Example](docs/demo-accounts.example.md) · [Release Checklist](docs/release-checklist.md) · [Known Limitations](docs/known-limitations.md)

### 18. Future Enhancements

*(Proposed future extensions — not implemented in `v1.0.0`)*:
- Authorized Eurogrip Connect / ERP and DMS integration.
- Approved official technical knowledge & warranty catalog integration.
- Shared-equipment ToolBank and micro-financing pilots.
- Additional regional Indian languages beyond English, Hindi, and Marathi.
