# Security Review & Hardening Report (Phase 8.1)

## 1. Security Configuration Verification
- **Authentication & Cookies**: `bcryptjs` hashing, `HttpOnly`, `SameSite=Lax`, `Secure` in `NODE_ENV=production`, DB-backed `Session` table with logout revocation, and `AuthService` guard refusing `DEMO_AUTH_ENABLED=true` when `NODE_ENV=production`.
- **Login & Public Rate Limiting**:
  - `POST /api/v1/auth/login` enforces per-IP rate limiting (60 attempts / 60s window -> HTTP `429`).
  - `GET /api/v1/public/referrals/:token` enforces `checkPublicRateLimit(ip)`.
- **Reverse Proxy & CORS**:
  - `app.set('trust proxy', 1)` assumes **exactly one** trusted reverse proxy hop (e.g., Nginx in `docker-compose.prod.yml` or a single cloud load balancer). Multi-hop proxy chains must adjust `trust proxy` accordingly so `req.ip` cannot be spoofed.
  - Wildcard `CORS_ORIGIN=*` is rejected at startup when credentials are enabled.
- **Swagger & Nginx Privacy Headers**:
  - `/api/docs` is disabled in `NODE_ENV=production` unless `ENABLE_SWAGGER=true`, and [apps/web/nginx.conf](file:///c:/Users/marat/Downloads/3%20rd%20Year/EUROGRIP%20UDAAN/apps/web/nginx.conf) explicitly returns `404` on `/api/docs`.
  - `/r/:token` and `/identity/:token` use `rewrite ^ /index.html break;` in Nginx so `Cache-Control: no-store` and `Referrer-Policy: no-referrer` are actually emitted (verified via production container smoke test: `REF=200 REF_CC=no-store REF_RP=no-referrer ID_CC=no-store DOCS=404`).

## 2. Dependency Security Audit (`npm audit --omit=dev`)
Summary: **0 critical**, **5 high**, **1 moderate** (6 total). No `npm audit fix --force` was run to avoid breaking pinned Prisma 6 / i18next / Zod compatibility.

| Package | Installed | Advisory | Severity | Direct? | Vulnerable Range | Runtime Usage & Exploitability | Remediation / Compensating Control |
|---|---|---|---|---|---|---|---|
| `zod` | `3.25.76` | `GHSA-mrhx-c7xc-m3w5` (Memory exhaustion on oversized constrained collections) | High (CVSS 7.5) | Direct (`@udaan/web`) | `<4.6.6` | Client-side browser form validation only (`@hookform/resolvers ^4.1.3`); **not** used on `@udaan/api`. | Upgrading to `4.6.7` is a semver-major change; backend API uses `class-validator` with `1mb` JSON limit. |
| `i18next` | `24.2.3` | `GHSA-6jcc-5g8w-32mx` (`deepExtend` prototype pollution/DoS) | Moderate (CVSS 5.9) | Direct (`@udaan/web`) | `<26.3.4` | Client-side static EN/HI/MR resource bundles only; never merges untrusted server/user JSON. | Upgrading to `27.2.11` is semver-major; static local bundles only. |
| `prisma` | `6.19.3` | Transitive via `@prisma/config` | High | Direct (`@udaan/api`) | `6.13.0-dev.1 - 8.1.0-dev.4` | CLI migration/generation tool only; **not** executed in runtime API request path (`@prisma/client` runs queries). | Upgrading Prisma 6 -> 8 is major; CLI is never exposed to untrusted input. |
| `@prisma/config` | transitive | Transitive via `deepmerge-ts`, `effect` | High | Transitive (`prisma`) | `>=6.13.0-dev.1` | CLI config loading only. | Same as `prisma`. |
| `deepmerge-ts` | transitive | `GHSA-ggr8-5vv4-36mx` (Stack exhaustion on recursive graphs) | High | Transitive (`@prisma/config`) | `<8.0.0` | CLI config loading only; not reachable from HTTP API. | Same as `prisma`. |
| `effect` | transitive | `GHSA-7589-6fvf-x4pw` (ReDoS in `Schema.TemplateLiteral`) | High | Transitive (`@prisma/config`) | `<=3.22.0` | CLI config loading only; not reachable from HTTP API. | Same as `prisma`. |
