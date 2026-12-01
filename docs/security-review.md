# Security Review & Hardening Report

## Controls Verified
1. **Authentication & Sessions**: `bcryptjs` password hashing, `HttpOnly` + `SameSite=Lax` + `Secure` (in `NODE_ENV=production`) session cookies, DB-backed `Session` table with logout revocation, and `AuthService` production guard refusing `DEMO_AUTH_ENABLED=true` when `NODE_ENV=production`.
2. **Authorization & Scope**: `AuthGuard`, `RolesGuard`, and `ScopeService` enforce role + region/cluster/dealerHub/workshop ownership on every protected endpoint. Mechanics cannot self-verify, self-assess practical skills, or elevate recognition.
3. **Input, CSRF, CORS & Headers**: `ValidationPipe` (`whitelist: true`, `forbidNonWhitelisted: true`), `OriginCsrfMiddleware`, `helmet()`, `1mb` JSON payload limit, explicit `CORS_ORIGIN` (wildcard `*` rejected), `trust proxy = 1`, and Swagger `/api/docs` disabled in production unless `ENABLE_SWAGGER=true`.
4. **Referral & Identity Tokens**: 128-bit `crypto.randomBytes` referral tokens hashed with `SHA-256`; separate `publicToken` for `/public/identity/:token`; `Cache-Control: no-store` and `Referrer-Policy: no-referrer` enforced.
5. **CSV & Service Worker**: CSV export sanitizes formula-injection prefixes (`=`, `+`, `-`, `@`, `\t`, `\r`); `sw.js` caches only static shell + static learning curriculum and leaves all auth/financial/referral/identity/analytics routes network-only; logout clears IndexedDB offline drafts.
6. **Database Reset Safety**: `seed-guard.ts` fails closed unless `DATABASE_URL` positively identifies `localhost`/`127.0.0.1`/`::1`/`udaan-postgres` and `udaan_test` or `udaan_browser_test` in non-production.

## Dependency Security Audit (`npm audit --omit=dev`)
- **Critical**: `0`
- **High**: `5` (`prisma`, `@prisma/config`, `deepmerge-ts`, `effect` in Prisma CLI tooling; `zod` memory exhaustion on oversized collections)
- **Moderate**: `1` (`i18next` `deepExtend` prototype-pollution/DoS)
- **Risk Assessment**: No unauthenticated RCE or critical runtime vulnerability in request-handling dependencies. `npm audit fix --force` was deliberately not run to preserve pinned compatible Prisma/Nest/i18next versions.
