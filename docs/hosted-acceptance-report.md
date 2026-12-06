# Eurogrip Udaan — Phase 9 Hosted Acceptance Report

> **Student Competition Prototype Notice (Eurogrip × Unstop Case Study 4):**
> Eurogrip Udaan is a student competition prototype using **synthetic demonstration data** and **illustrative financial projections**. It does not represent actual Eurogrip commercial sales, measured field ROI, or an official Eurogrip endorsement.

**Date:** 2026-12-06  
**Frontend URL:** https://eurogrip-udaan-pl38.vercel.app  
**Backend URL:** https://eurogrip-udaan.vercel.app  
**Database:** Neon PostgreSQL (`neondb`, Singapore `ap-southeast-1`, production branch)  
**Verified Code Commit:** `654294063638843a40911491ee1a0f27bda16182` (`v1.0.0` tag preserved)

---

## 1. Evidence Classification

| Category | Scope & Basis |
|---|---|
| **Actual Measured Results** | HTTP status codes, CORS/privacy/cookie headers, live Playwright DOM/network checks, `npm audit` counts, and local test suite pass counts directly observed on 2026-12-06. |
| **Workflows Fully Executed (Hosted)** | Login, session persistence across reload, logout, unauthorized route blocking, cross-territory `403` isolation, Referral QR generation (`/m/refer`), anonymous public `/r/:token` and `/identity/:token` rendering, live `EN`/`HI`/`MR` switching, PWA Service Worker registration, and offline fallback reload. |
| **Screens & Routes Verified (Hosted)** | Non-destructive rendering of `/m/passport`, `/m/tools`, `/m/learning`, `/m/tyre-health`, `/regional/budgets`, `/regional/requests`, `/regional/advocacy`, `/admin`, and `/admin/intelligence` (without mutating hosted transactional records). |
| **Workflows Verified via Local Automated Tests** | Full transactional mutations (workshop onboarding, N2V approval, budget reservation/ledger, PO batching, goods receipt, handover, dealer referral redemption, purchase verification & reversal, server quiz grading, practical assessment, recognition issuance, support tickets, offline draft sync) verified across `6/6` API PostgreSQL integration suites (`9/9` tests) and `7/7` Playwright E2E suites. |
| **Synthetic Demonstration Data** | All `9` accounts, `3` workshops, `1` distributor, `6` equipment items, `7` catalog items, `2` regional budgets, and `4` pilot observations seeded by `seed-hosted-demo.ts`. |
| **Illustrative Financial Projections** | The 10,000-workshop financial simulator and DiD pilot scenario parameters are modeling assumptions for competition analysis, not measured Eurogrip impact. |

---

## 2. Deployment & Infrastructure Verification (Measured)

| Check | Target | Observed Result |
|---|---|---|
| Frontend availability | `GET https://eurogrip-udaan-pl38.vercel.app/` | `200 OK` (`757` bytes HTML) |
| Direct backend health | `GET https://eurogrip-udaan.vercel.app/api/v1/health` | `200 OK`, `status: "ok"`, `db: "connected"` |
| Frontend API rewrite | `GET https://eurogrip-udaan-pl38.vercel.app/api/v1/health` | `200 OK`, `status: "ok"`, `db: "connected"` |
| CORS preflight (trusted) | `OPTIONS /api/v1/auth/login` (`Origin: https://eurogrip-udaan-pl38.vercel.app`) | `204`, `Access-Control-Allow-Origin: https://eurogrip-udaan-pl38.vercel.app`, `Access-Control-Allow-Credentials: true` |
| CORS preflight (untrusted) | `OPTIONS /api/v1/auth/login` (`Origin: https://evil.example.com`) | `Access-Control-Allow-Origin` omitted (`null`) |
| Production demo bypass | `GET https://eurogrip-udaan-pl38.vercel.app/api/v1/auth/demo-accounts` | `401 Unauthorized` (`DEMO_AUTH_ENABLED=false`) |
| Neon schema & seed | `prisma migrate deploy` + `db:seed:hosted` | `7/7` migrations applied, `83` public tables, `9` synthetic accounts across `6` roles |

---

## 3. Credential Security & Rotation Status

- **Hosted demo account passwords:** Rotated via `HOSTED_DEMO_PASSWORD` (38-character generated secret stored only outside Git in `.env.neon.local`) and synced to `neondb` via `npm run db:seed:hosted --workspace=@udaan/api`.
- **Active DB sessions:** Checked and revoked (`REVOKED_SESSIONS_COUNT=0` active rows remaining).
- **Dashboard credentials (`JWT_SECRET` & Neon DB role password):** Cannot be inspected or rotated from the local CLI without Neon Console / Vercel Dashboard access. Operator confirmation/rotation in the Neon Console (reset DB role password and update Vercel + `.env.neon.local`) and Vercel Project Settings (rotate `JWT_SECRET` and redeploy backend) is required if not already completed.

---

## 4. Stakeholder Portal Verification (Hosted)

All 6 stakeholder portals were verified in headless Chromium against `https://eurogrip-udaan-pl38.vercel.app` with `0` uncaught `pageerror` exceptions:

| Role | Demo Username | Portal Path | Login | Reload Persistence | Unauthorized Route Blocked | Logout |
|---|---|---|---|---|---|---|
| Mechanic | `mech_pune_ns` | `/m` | `200 OK` | Pass | Pass (`/admin/intelligence`) | Verified via UI/session |
| Dealer | `dealer_pune` | `/dealer` | `200 OK` | Pass | Pass (`/admin/intelligence`) | Pass (`/login`) |
| Field Representative | `field_pune` | `/field` | `200 OK` | Pass | Pass (`/admin/intelligence`) | Pass (`/login`) |
| Distributor | `dist_mh` | `/distributor` | `200 OK` | Pass | Pass (`/admin/intelligence`) | Pass (`/login`) |
| Regional Admin (MH) | `admin_mh` | `/regional` | `200 OK` | Pass | Pass (`/admin/intelligence`) | Pass (`/login`) |
| National Admin | `admin_national` | `/admin` | `200 OK` | Pass | N/A | Pass (`/login`) |

- **Territory isolation (Measured):** Logging in as `admin_ka` (Karnataka Regional Admin) returns only `UDN-KA-BLR-0001` (`total: 1`) from `GET /api/v1/workshops` and returns `403 Forbidden` when requesting a Maharashtra workshop ID directly.

---

## 5. Hosted Workflows, PWA & Security Checks

- **Executed end-to-end on host:**
  - Referral QR generation (`https://eurogrip-udaan-pl38.vercel.app/r/...`) and anonymous `/r/:token` rendering (`200 OK`, `Cache-Control: no-store`, `Referrer-Policy: no-referrer`).
  - Public Identity Card `/identity/70cacb8d01f26157ac65b3e3` rendering (`200 OK`, `Cache-Control: no-store`, `Referrer-Policy: no-referrer`).
  - Live `EN` → `HI` → `MR` → `EN` switching on `/m`.
  - PWA manifest (`/manifest.webmanifest`), active Service Worker (`swCount: 1`), offline fallback reload, and Cache Storage (`udaan-static-v1`, `udaan-learning-v1` caching only static assets and `/api/v1/learning/modules`, with no PII/auth/workshop/referral responses cached).
  - Cookie flags on `POST /api/v1/auth/login`: `udaan_session` with `HttpOnly; Secure; SameSite=Lax; Path=/`.
- **Screen/route rendering verified on host (non-destructive, no hosted state mutation):**
  - `/m/passport`, `/m/tools`, `/m/learning`, `/m/tyre-health`, `/regional/budgets`, `/regional/requests`, `/regional/advocacy`, `/admin`, and `/admin/intelligence`.
- **Known Limitations:**
  - Serverless rate limiting (`RateLimitGuard`) uses per-instance in-memory state rather than a distributed store.
  - `npm audit --omit=dev` reports `0` critical runtime advisories (`6` non-critical: `1` moderate `i18next`, `5` high across `zod` and `prisma` CLI transitive deps); the `2` critical advisories (`tinypool` / `vitest`) are dev/test-only dependencies.
