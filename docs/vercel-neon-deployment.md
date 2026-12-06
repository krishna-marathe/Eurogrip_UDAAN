# Eurogrip Udaan — Vercel + Neon Deployment Guide

> **Deployment Architecture:** Two separate Vercel projects from the same GitHub monorepo (`https://github.com/krishna-marathe/Eurogrip_UDAAN`) connected to a dedicated **Neon PostgreSQL 16** database, with same-origin `/api/v1/*` rewrites on the frontend project so `HttpOnly` session cookies and `OriginCsrfMiddleware` work seamlessly over HTTPS.

---

## 1. Prerequisites
- A Vercel account connected to GitHub (`https://github.com/krishna-marathe/Eurogrip_UDAAN`, branch `master`, tag `v1.0.0`).
- A **Neon PostgreSQL** project (`PostgreSQL 16`, TLS enabled `sslmode=require`) with **two** connection strings:
  - **Pooled URL (`DATABASE_URL`)**: hostname includes `-pooler` (PgBouncer transaction mode for serverless API runtime).
  - **Direct URL (`DIRECT_URL`)**: unpooled hostname (for `prisma migrate deploy`).

> **Never** connect a hosted Vercel deployment to `udaan_dev`, `udaan_test`, or `udaan_browser_test`, and **never** run `prisma migrate reset` or upload local development backups to Neon.

---

## 2. Vercel Backend Project (`apps/api`)

Import the GitHub repository into Vercel as Project 1 (e.g., `eurogrip-udaan-api`):
- **Root Directory**: `apps/api` (enable *"Include files outside the root directory in the Build Step"*)
- **Framework Preset**: `NestJS` (uses [apps/api/vercel.json](../../apps/api/vercel.json) & [apps/api/src/main.ts](../../apps/api/src/main.ts) serverless handler)
- **Install Command**: `cd ../.. && npm ci --include=dev`
- **Build Command**: `npm run build` *(automatically builds `@udaan/shared`, runs `prisma generate`, and runs `nest build`)*
- **Output Directory**: *(N/A — leave default)*

### Backend Environment Variables (`apps/api`)
| Variable | Required | Example / Placeholder | Notes |
|---|---|---|---|
| `NODE_ENV` | Yes | `production` | Enforces `Secure` cookies, disables Swagger & demo-auth bypass |
| `DATABASE_URL` | Yes | `postgresql://USER:PASS@ep-xxx-pooler.region.aws.neon.tech/neondb?sslmode=require` | Neon **pooled** URL |
| `DIRECT_URL` | Yes | `postgresql://USER:PASS@ep-xxx.region.aws.neon.tech/neondb?sslmode=require` | Neon **direct** (unpooled) URL |
| `JWT_SECRET` | Yes | `<32+-char-random-secret>` | Used to sign session JWTs |
| `COOKIE_NAME` | Optional | `udaan_session` | Defaults to `udaan_session` |
| `DEMO_AUTH_ENABLED` | Yes | `false` | **Must be `false` in production** (API refuses to boot if `true`) |
| `CORS_ORIGIN` | Yes | `https://your-frontend.vercel.app` | Exact frontend origin (wildcard `*` rejected) |
| `PUBLIC_BASE_URL` | Yes | `https://your-frontend.vercel.app` | Used to generate `/r/:token` QR URLs |
| `ENABLE_SWAGGER` | Optional | `false` | Omit or `false` to keep `/api/docs` disabled |

---

## 3. Vercel Frontend Project (`apps/web`)

1. Before deploying `apps/web`, update the `/api/v1/:path*` destination in [apps/web/vercel.json](../../apps/web/vercel.json) to match your deployed Vercel Backend URL (e.g. `https://eurogrip-udaan-api.vercel.app/api/v1/:path*`).
2. Import the same GitHub repository into Vercel as Project 2 (e.g., `eurogrip-udaan-web`):
   - **Root Directory**: `apps/web`
   - **Framework Preset**: `Vite`
   - **Install Command**: `cd ../.. && npm ci --include=dev`
   - **Build Command**: `cd ../.. && npm run build --workspace=@udaan/shared && npm run build --workspace=@udaan/web`
   - **Output Directory**: `dist`

### Frontend Environment Variables (`apps/web`)
| Variable | Required | Example / Placeholder | Notes |
|---|---|---|---|
| `VITE_API_BASE_URL` | Yes | `/api/v1` | Same-origin rewrite path (never put DB URLs or secrets in `VITE_*`) |
| `VITE_APP_ENV` | Optional | `demo` | Display environment label |

---

## 4. Database Migration & Safe Synthetic Demo Provisioning

Run these commands locally against your Neon `DATABASE_URL` + `DIRECT_URL` (using PowerShell placeholders):

```powershell
# 1. Apply forward migrations (NEVER use prisma migrate reset)
$env:DATABASE_URL="postgresql://USER:PASS@ep-xxx-pooler.region.aws.neon.tech/neondb?sslmode=require"
$env:DIRECT_URL="postgresql://USER:PASS@ep-xxx.region.aws.neon.tech/neondb?sslmode=require"
npx prisma migrate deploy --schema=apps/api/prisma/schema.prisma

# 2. Non-destructively provision synthetic demo accounts & data with a strong password
$env:HOSTED_DEMO_PROVISION="true"
$env:HOSTED_DEMO_PASSWORD="<strong-12+-char-password-not-default>"
npm run db:seed:hosted --workspace=@udaan/api
```

---

## 5. CLI Deployment & Hosted Smoke Verification

```bash
# Deploy Backend first, then Frontend
cd apps/api && vercel --prod
cd ../web && vercel --prod
```

After both deployments succeed, verify on the live HTTPS frontend URL:
1. `GET https://your-frontend.vercel.app/api/v1/health` → `200 OK`
2. `GET https://your-frontend.vercel.app/api/docs` → `404` (Swagger disabled)
3. `GET https://your-frontend.vercel.app/api/v1/auth/demo-accounts` → `401` (Demo account listing disabled)
4. `GET https://your-frontend.vercel.app/manifest.webmanifest` & `/sw.js` → `200 OK`
5. `GET https://your-frontend.vercel.app/r/testtoken` → `Cache-Control: no-store`, `Referrer-Policy: no-referrer`
6. Sign in with a provisioned synthetic account, verify Growth Passport, N2V assessment, referral QR on a second mobile device, purchase verification, Intelligence Center, and logout session invalidation.

---

## 6. Serverless Architecture Notes
- **Rate Limiting**: `AuthController` (`POST /auth/login`) and `AdvocacyService` (`GET /public/referrals/:token`) use process-local in-memory `Map` windows, which provide best-effort protection per warm Vercel Function instance rather than global cross-instance enforcement. Enable Vercel Attack Challenge / WAF rate-limiting rules in the Vercel Dashboard for production traffic.
- **Sessions**: Stored in PostgreSQL (`Session` table), so session validation and logout revocation work reliably across stateless Vercel Function instances.
