# Eurogrip Udaan — Progress Log

## Current Status: Phase 1 — Foundation (Completed, awaiting user review)

### Completed Phases
- **Phase 0 — Planning**: Inspected workspace, verified prerequisites (`Node v24.7.0`, `npm 11.6.1`, `Docker 28.5.1`, `Git 2.51.0`), and produced the approved 20-section implementation plan artifact.
- **Phase 1 — Foundation**:
  - Created npm workspaces monorepo (`packages/shared`, `apps/api`, `apps/web`), `.gitignore`, `.env.example`, `docker-compose.yml` (PostgreSQL 16 on host port `55432`), and `.github/workflows/ci.yml`.
  - Built `@udaan/shared` with core enums (`Role`, `ScopeType`, `StockingType`, `VerificationStatus`, `BenefitRequestStatus`), INR paise formatter, and deterministic `calculateN2VScore`.
  - Authored Prisma schema (`apps/api/prisma/schema.prisma`) and applied initial migration `20261130190316_init_foundation` against Docker PostgreSQL (`udaan_dev`).
  - Created deterministic synthetic demo seed (`apps/api/prisma/seed.ts`) with Maharashtra (`Pune`, `Nashik`) & Karnataka (`Bengaluru`) territories, 3 workshops, and 9 demo accounts.
  - Implemented NestJS 11 REST API (`/api/v1`) with Swagger (`/api/docs`), Helmet, CORS, `GET /api/v1/health`, `HttpOnly` cookie session auth (`/auth/login`, `/auth/logout`, `/auth/demo-accounts`, `/users/me`), production demo-auth guard, `AuthGuard`, `RolesGuard`, and `ScopeService` (`GET /api/v1/workshops` scoped by role/territory/membership).
  - Implemented React 18 + Vite + Tailwind CSS web shell with restrained orange/charcoal/white theme, `i18next` (`en`, `hi`, `mr`), `PublicLayout`, `MobileMechanicLayout`, `DesktopPortalLayout`, `DemoBanner`, explicit `Loading/Empty/Error/PermissionDenied` states, `/login`, and role-protected routes.

### Deviations & Rationale
- **Docker PostgreSQL host port `55432`**: Local ports `5432` and `5433` were already allocated on the host machine; mapped `55432:5432` in `docker-compose.yml` and `.env.example`.
- **React `18.3.1`**: Selected React 18.3.1 instead of React 19 to ensure clean peer-dependency compatibility with Recharts and React Testing Library.
- **`@udaan/shared` CommonJS target**: Compiled `@udaan/shared` as CommonJS so NestJS runtime, Jest e2e, Vite, and Vitest all consume it cleanly without ESM/CJS loader friction.

### Verification Commands & Results
- `npm run lint` — Passed across `@udaan/shared`, `@udaan/api`, `@udaan/web`.
- `npm run typecheck` — Passed across `@udaan/shared`, `@udaan/api`, `@udaan/web`.
- `npm run build` — Passed across `@udaan/shared`, `@udaan/api`, `@udaan/web`.
- `npm run test` — Passed (`@udaan/shared`: 4/4 Vitest; `@udaan/api`: 1/1 Jest; `@udaan/web`: 1/1 Vitest).
- `npm run test:e2e --workspace=@udaan/api` — Passed (4/4 Supertest against live Docker PostgreSQL: `/health`, `401` unauthenticated, mechanic workshop scope isolation, Karnataka regional admin territory isolation).
- Note: Browser smoke test with Playwright is scheduled starting Phase 2/7; UI components were verified via Vitest + Vite production build in Phase 1.

### Remaining Work
- **Phase 2 — Workshop & Passport** (awaiting user approval to begin).
