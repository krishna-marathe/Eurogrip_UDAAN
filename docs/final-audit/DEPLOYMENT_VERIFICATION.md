# Deployment Verification Report

- **Frontend:** https://eurogrip-udaan-pl38.vercel.app (`apps/web`, Vite preset, `/api/v1/:path*` rewrite → `https://eurogrip-udaan.vercel.app/api/v1/:path*`)
- **Backend:** https://eurogrip-udaan.vercel.app (`apps/api`, NestJS serverless handler with `initPromise` deduplication)
- **Database:** Neon PostgreSQL (`neondb`, Singapore `ap-southeast-1`, `9/9` Prisma migrations applied, `Database schema is up to date!`)
- **GitHub:** `krishna-marathe/Eurogrip_UDAAN` (`master` at `47150360985819b1b16772e14007b6db144a1c34`, `v1.0.0` preserved)

| Endpoint / Check | Observed Result |
|---|---|
| `GET https://eurogrip-udaan.vercel.app/api/v1/health` | `200 OK`, `status: "ok"`, `db: "connected"` |
| `GET https://eurogrip-udaan-pl38.vercel.app/api/v1/health` | `200 OK`, `status: "ok"`, `db: "connected"` |
| `GET https://eurogrip-udaan-pl38.vercel.app/api/v1/auth/status` | `200 OK`, `{"publicRegistrationEnabled":false,"emailDeliveryConfigured":true}` |
| `GET https://eurogrip-udaan-pl38.vercel.app/sw.js` | `udaan-static-v2` active |
| `POST https://eurogrip-udaan-pl38.vercel.app/api/v1/admin/invitations` (authorized MH) | `201`, `emailDeliveryConfigured: true`, `emailDelivered: true` |
| Hosted UI across 6 portals + `/`, `/login`, `/register` | `0` `pageerror`s, `0` console errors |
