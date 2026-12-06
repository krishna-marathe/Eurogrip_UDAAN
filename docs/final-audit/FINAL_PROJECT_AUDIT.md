# Eurogrip Udaan — Final Master Project Audit

> **Student Competition Prototype Notice:**
> Eurogrip Udaan is a student competition prototype for **Eurogrip × Unstop Case Study 4** (PS4 — Mechanic and Puncture Shop Advocacy Ecosystem). All seeded workshops, budgets, referrals, pilot observations, and financial simulator projections use **synthetic demonstration data** and **illustrative modeling assumptions**, not official Eurogrip commercial sales or live ERP integrations.

**Audit Date:** 2026-12-06  
**Repository:** `https://github.com/krishna-marathe/Eurogrip_UDAAN` (`master` at `47150360985819b1b16772e14007b6db144a1c34`, `v1.0.0` tag preserved)  
**Production Frontend:** https://eurogrip-udaan-pl38.vercel.app  
**Production Backend:** https://eurogrip-udaan.vercel.app  

---

## 1. Architecture & Technology Stack

- **Monorepo:** npm workspaces (`packages/shared`, `apps/api`, `apps/web`).
- **Frontend (`apps/web`):** React `18.3.1`, TypeScript `5.8.2`, Vite `7.3.8`, Tailwind CSS `3.4.17`, React Router `7.4.0`, TanStack React Query `5.69.0`, React Hook Form `7.54.2`, Zod `3.24.2`, Recharts `3.11.3`, `i18next` `24.2.3` (`en`, `hi`, `mr`), `qrcode.react` `4.2.0`, and PWA Service Worker (`udaan-static-v2`, `udaan-learning-v1`) + IndexedDB offline drafts.
- **Backend (`apps/api`):** NestJS `11.0.1`, Prisma ORM `6.19.3` (`@prisma/client`), `bcryptjs`, `jsonwebtoken`, `helmet`, `cookie-parser`, `class-validator`, `class-transformer`, Swagger/OpenAPI (`@nestjs/swagger`, disabled in production).
- **Database:** Neon PostgreSQL (`neondb`, Singapore `ap-southeast-1`, PostgreSQL `18.7`, `86` Prisma models across `9` applied forward-only migrations).
- **Email Provider:** Resend HTTPS API (`https://api.resend.com/emails`) via native Node `fetch` (`email-delivery.service.ts` + localized EN/HI/MR `email-templates.ts`).

---

## 2. Repository Completeness & Code Hygiene

- **File Inventory:** `374` tracked/workspace paths listed in `PROJECT_STRUCTURE.txt`.
- **Backend Modules (14 feature modules + Prisma/Health):** `auth`, `onboarding`, `workshops`, `passport`, `benefits`, `budgets`, `procurement`, `logistics`, `advocacy`, `intelligence`, `learning`, `recognition`, `tyre-health`, `support`.
- **TODO / FIXME Scan:** `0` occurrences across `apps/` and `packages/`.
- **Simulated / Synthetic Elements:**
  - `seed.ts` / `seed-hosted-demo.ts`: synthetic Maharashtra (`MH`) & Karnataka (`KA`) workshops, dealers, distributors, budgets, and pilot observations (`isDemoSeed: true`).
  - `FinancialSimulatorView` & `calculateFinancialScenario`: illustrative 10,000-workshop scenario modeling assumptions (not actual Eurogrip commercial ROI).
  - `Procurement` & `PurchaseOrder`: simulated PO/invoice reconciliation (no live ERP/payment gateway).
  - `EmailDeliveryService`: live Resend HTTPS delivery configured on Vercel; Resend sandbox (`onboarding@resend.dev`) limits recipients to the Resend account owner's email until a custom domain is verified.
- **Dead Routes / Non-Functional Controls:** `0` dead routes or stub buttons identified across audited portals; `publicRegistrationEnabled=false` intentionally disables public sign-up submission on `/register` with a localized restriction notice.

---

## 3. Environment Variable Names (Values Never Printed)

- **Backend (`apps/api`):** `DATABASE_URL`, `DIRECT_URL`, `JWT_SECRET`, `COOKIE_NAME`, `CORS_ORIGIN`, `PUBLIC_BASE_URL`, `NODE_ENV`, `PORT`, `API_PORT`, `VERCEL`, `ENABLE_SWAGGER`, `DEMO_AUTH_ENABLED`, `DEMO_SEED_PASSWORD`, `PUBLIC_REGISTRATION_ENABLED`, `HOSTED_TEST_REGISTRATION`, `EMAIL_PROVIDER_ENABLED`, `RESEND_API_KEY`, `EMAIL_FROM`, `TEST_CAPTURE_AUTH_TOKENS`, `REFERRAL_VALIDITY_DAYS`, `UTILIZATION_REVIEW_DAYS`.
- **Frontend (`apps/web`):** `VITE_API_BASE_URL`, `VITE_DEMO_AUTH_ENABLED`.
