# Automated & Hosted Test Results

## 1. Local Automated Suites (Verified 2026-12-06)

| Suite | Command | Result | Scope & Notes |
|---|---|---|---|
| ESLint | `npm run lint` | **Passed** (`0` errors) | All workspaces |
| TypeScript | `npm run typecheck` | **Passed** (`0` errors) | `@udaan/shared`, `@udaan/api`, `@udaan/web` |
| Production Build | `npm run build` | **Passed** | `@udaan/shared`, Prisma Client v6.19.3 + `@udaan/api`, `@udaan/web` Vite bundle |
| Unit Tests | `npm run test` | **20/20 Passed** | `@udaan/shared` (`11/11`), `@udaan/api` (`8/8`, mocked `fetch` for Resend & recovery decoupling), `@udaan/web` (`1/1`) |
| API PostgreSQL Integration | `npm run test:e2e --workspace=@udaan/api` | **8/8 suites, 11/11 tests Passed** | Isolated `udaan_test` (`app`, `phase3`–`phase7`, `phase10`, `phase10-2`) |
| Playwright Browser E2E | `npm run test:e2e:browser` | **8/8 suites Passed** | Isolated `udaan_browser_test` (`phase2`–`phase8`, `phase10-auth-onboarding`) |

## 2. Hosted Non-Destructive Verification (`eurogrip-udaan-pl38.vercel.app`)

- **Health & Status:** Backend `/api/v1/health` (`200`), Frontend rewrite `/api/v1/health` (`200`), `/api/v1/auth/status` (`{"publicRegistrationEnabled":false,"emailDeliveryConfigured":true}`).
- **All 6 Stakeholder Portals:** `mech_pune_ns` (`/m`, `/m/passport`), `dealer_pune` (`/dealer`), `field_pune` (`/field`), `dist_mh` (`/distributor`), `admin_mh` (`/regional`), `admin_national` (`/admin`, `/admin/intelligence`) all logged in (`200 OK`) with `0` `pageerror`s and `0` console errors.
- **Controlled Resend Invitation Dispatch:** `POST /api/v1/admin/invitations` by `admin_mh` to `RESEND_TEST_RECIPIENT` returned `201` (`emailDeliveryConfigured: true`, `emailDelivered: true`); unauthenticated (`401`), cross-territory KA (`403`), and `REGIONAL_ADMIN` escalation (`403`) were rejected.
- **Pending Manual Step:** Inbox confirmation and completion of the `/invite/accept` → login → password recovery → reset → session revocation cycle by the Resend account owner.
