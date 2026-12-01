# Deployment Guide (Production & Hosted Demo)

## Artifacts Provided
- `apps/api/Dockerfile` (multi-stage Node 22 Alpine, non-root `node` user, `/api/v1/health` check)
- `apps/web/Dockerfile` + `apps/web/nginx.conf` (Nginx SPA + `/api/v1/` reverse proxy + `no-store` on `/r/` & `/identity/`)
- `docker-compose.prod.yml` (template requiring explicit env vars; no embedded secrets)
- `.github/workflows/ci.yml` (automated lint, typecheck, build, unit, and PostgreSQL integration checks)

## Hosted Release Procedure (When Authorized)
1. Provision managed PostgreSQL 16 + HTTPS reverse proxy.
2. Set production env vars (`NODE_ENV=production`, `DEMO_AUTH_ENABLED=false`, 32+ char `JWT_SECRET`, explicit `CORS_ORIGIN` & `PUBLIC_BASE_URL`, `DATABASE_URL`).
3. Apply forward migrations: `npx prisma migrate deploy --schema=apps/api/prisma/schema.prisma`.
4. Provision scoped synthetic demo accounts (never leave `DEMO_AUTH_ENABLED=true` in production).
5. Build and start containers: `docker compose -f docker-compose.prod.yml up -d --build`.
6. Verify `/api/v1/health`, HTTPS cookies, CSRF origin checks, `/r/:token` QR links, and PWA manifest.

## Status
- **Deployment Status**: `DEPLOYMENT_READY` locally (Dockerfiles and compose template created); **not deployed** to external paid hosting without explicit authorization.
