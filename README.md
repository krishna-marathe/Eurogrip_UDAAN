# EUROGRIP UDAAN — Mechanic Growth & Advocacy Ecosystem

> **Student Competition Prototype (Eurogrip × Unstop Case Study 4).**
> Uses synthetic seed data only. Does not claim official Eurogrip endorsement, live ERP integration, real sales, or official government/corporate certification.

## Overview
Eurogrip Udaan is a database-driven business-development partnership platform for independent two-wheeler mechanics and roadside puncture shops. Instead of sales quotas or cashback points, Udaan pairs a **Personalized Growth Passport**, a **Needs-to-Value (N2V) functional equipment engine**, a **Dealer-Led Influence Network**, **competency-based non-sales recognition**, and **Difference-in-Differences (DiD) impact intelligence**.

## Core Innovations
1. **Growth Passport & Permanent Influence ID**: Workshop-level development record (`UDN-<REGION>-<CLUSTER>-<SEQ>`) independent of tyre sales.
2. **Needs-to-Value (N2V) Engine**: Transparent 0–100 rubric scoring (`Need 35% + Utilization 25% + Business Impact 20% + Cost-Effectiveness 10% + Prior History 10%`) with atomic regional budget reservations (`Available = Allocated - Reserved - Committed - Spent`).
3. **Dealer-Led Influence Network**: Single-use 128-bit cryptographic referral QR/links connecting non-stocking puncture shops to participating Dealer Hubs, with independent purchase verification and full reversal accounting.
4. **Professional Recognition & Learning**: `Partner` (workshop), `Skilled`, and `Expert` (individual mechanic) levels backed by server-graded quizzes and authorized practical rubrics—never sales volume.
5. **Intelligence Center**: Real PostgreSQL operational analytics, DiD pilot impact (`+80` tyres / `+10 pp` synthetic demo), interactive 10,000-workshop financial simulator (`₹3.50 Cr` / `29,090` workshop ceiling), 5 expansion readiness gates, and explainable fraud review.

## Architecture & Tech Stack
- **Monorepo**: npm workspaces (`packages/shared`, `apps/api`, `apps/web`).
- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS, Recharts, `i18next` (`en`, `hi`, `mr`), PWA (`manifest.webmanifest`, allowlisted `sw.js`, IndexedDB offline drafts).
- **Backend**: NestJS 11 modular monolith, Prisma ORM 6, PostgreSQL 16 (Docker port `55432`).

## Local Setup & Startup
1. **Start PostgreSQL**:
   ```bash
   docker compose up -d
   ```
2. **Configure environment**: Copy `.env.example` to `.env` (keep `DEMO_AUTH_ENABLED=true` only for local dev).
3. **Install dependencies & migrate**:
   ```bash
   npm ci
   npx prisma migrate deploy --schema=apps/api/prisma/schema.prisma
   npm run db:seed
   ```
4. **Launch API & Web**:
   ```bash
   npm run dev:api
   npm run dev:web
   ```
   Open `http://localhost:5173`.

## Automated Testing (Isolated Databases)
- **Lint & Typecheck & Build**: `npm run lint && npm run typecheck && npm run build`
- **Unit Tests**: `npm run test`
- **PostgreSQL Integration Tests (`udaan_test`)**: `npm run test:e2e --workspace=@udaan/api`
- **Playwright Browser E2E (`udaan_browser_test`, ports `4100`/`5174`)**: `npm run test:e2e:browser`

## Documentation Index
- [Requirements Traceability](docs/requirements-traceability.md)
- [Final Test Report](docs/final-test-report.md)
- [Security Review](docs/security-review.md)
- [Performance Report](docs/performance-report.md)
- [Deployment Guide](docs/deployment-guide.md)
- [Backup & Recovery](docs/backup-and-recovery.md)
- [Demo Script](docs/demo-script.md) & [Demo Accounts Example](docs/demo-accounts.example.md)
- [Release Checklist](docs/release-checklist.md) & [Known Limitations](docs/known-limitations.md)
