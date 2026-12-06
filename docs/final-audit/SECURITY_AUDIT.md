# Security & Database Audit

## 1. Authentication, Session & Token Controls
- **Cookies:** `udaan_session` issued with `HttpOnly`, `Secure` (`NODE_ENV=production`), `SameSite=Lax`, `Path=/`, backed by PostgreSQL `Session` (`tokenHash` = SHA-256 of JWT, `8h` expiry).
- **Password Hashing:** `hashPassword` uses `bcrypt` (`10` rounds) for `<= 72` UTF-8 bytes and `sha256$<bcrypt>` for `> 72` bytes (preventing silent truncation while preserving compatibility with seeded accounts).
- **Verification / Recovery / Invitation Tokens:** 256-bit random tokens stored as SHA-256 `tokenHash` in `AuthToken`, single-use enforced via atomic `updateMany(..., where: { usedAt: null })`, with expiry (`24h` verification, `1h` reset, `72h` invitation).
- **Production Guards:**
  - `AuthService.onModuleInit()` throws if `DEMO_AUTH_ENABLED=true` in `NODE_ENV=production`.
  - `EmailDeliveryService.onModuleInit()` throws if `TEST_CAPTURE_AUTH_TOKENS=true` in `NODE_ENV=production`.
  - `PUBLIC_REGISTRATION_ENABLED=false` enforced on `eurogrip-udaan.vercel.app` (`503` on `/auth/register`, localized restriction notice on `/register`), while `forgotPassword` and `resetPassword` are decoupled via `assertPasswordRecoveryAllowed()` so existing authorized users can recover passwords whenever `EmailDeliveryService.isConfigured()` is `true`.
- **Analytics Isolation:** `IntelligenceService.buildWorkshopWhere()` excludes workshops linked to `isTestAccount: true` users.

## 2. Authorization, Territory & CSRF
- **RBAC & Scope:** `AuthGuard` + `RolesGuard` + `ScopeService` enforce role + territory (`NATIONAL`, `REGION`, `CLUSTER`, `DEALER_HUB`, `WORKSHOP`). Cross-territory MH/KA access returns `403`.
- **Invitation Boundaries (Verified Live on Host):**
  - Unauthenticated `POST /api/v1/admin/invitations` → `401`
  - `admin_mh` inviting KA `FIELD_REP` → `403`
  - `admin_mh` inviting `REGIONAL_ADMIN` → `403`
  - `admin_mh` inviting MH `FIELD_REP` → `201` (`emailDelivered: true`)
- **CSRF & CORS:** `OriginCsrfMiddleware` validates browser `Origin`/`Referer`; CORS allows `https://eurogrip-udaan-pl38.vercel.app` and omits untrusted origins.
- **Distributed Rate Limiting:** PostgreSQL `RateLimitBucket` (`RateLimitService`) provides atomic cross-instance counters with hashed IP keys and periodic expired-row cleanup.

## 3. Dependency Audit (`npm audit`)
- **Runtime (`npm audit --omit=dev`):** `0` critical, `5` high (`prisma`/`@prisma/config`/`deepmerge-ts`/`effect` are CLI/build-only and not imported by the NestJS runtime; `zod` `<4.6.6` is client-side form validation in `@udaan/web`, not used by the NestJS backend), `1` moderate (`i18next` `<26.3.4` static local translation bundles only), `6` total — **0 exploitable high/critical production runtime vulnerabilities**.
- **Dev/Test (`npm audit`):** `2` critical (`tinypool` / `vitest`, dev/test-only, not bundled into runtime).

## 4. Database Backup & Restoration Verification
- **Backup Created:** `scratch/neon-pre-phase10-2.dump` (`257,011` bytes, `554` TOC entries via `pg_restore --list`).
- **Disposable Test Restoration:** Restored into temporary local Docker DB `udaan_backup_restore_test` (`RESTORED_COUNTS|9|3|2`, matching `9` Users, `3` Workshops, `2` Budgets; `1` ignored PG 18 `transaction_timeout` GUC warning on local PG 16) and dropped cleanly.

## 5. Pending Dashboard Confirmations
- Confirm in **Neon Console** & **Vercel (`apps/api`)** whether previously exposed Neon DB credentials and Vercel `JWT_SECRET` have been rotated (cannot be inspected from local CLI).
