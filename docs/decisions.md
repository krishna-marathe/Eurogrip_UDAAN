# Architecture Decisions Log

1. **Docker PostgreSQL Port `55432`**: Defaulted host port mapping to `55432:5432` in `docker-compose.yml` and `.env.example` because host ports `5432`/`5433` may be occupied by existing local PostgreSQL services.
2. **React 18.3.1**: Selected React 18.3.1 for `@udaan/web` to ensure clean peer-dependency compatibility with Recharts, React Testing Library, and Tailwind/UI primitives.
3. **HttpOnly Cookie Sessions**: Demo authentication issues `HttpOnly`, `SameSite=Lax` signed JWT cookies backed by a PostgreSQL `Session` table (`tokenHash` stored at rest) rather than `localStorage` tokens, and refuses to start if `DEMO_AUTH_ENABLED=true` in `NODE_ENV=production`.
4. **Scoped Authorization in Backend**: `ScopeService` enforces role + territory (`REGION`, `CLUSTER`, `DEALER_HUB`, `WORKSHOP`) + workshop membership directly in Prisma queries.
5. **Origin/Referer CSRF Validation**: `OriginCsrfMiddleware` validates `Origin` and `Referer` headers against `CORS_ORIGIN` on all state-changing requests (`POST`, `PUT`, `PATCH`, `DELETE`) for cookie-authenticated endpoints.
6. **ESLint vs TypeScript Checks**: `npm run lint` runs ESLint (`eslint.config.mjs`), while `npm run typecheck` runs `tsc --noEmit` across all workspaces.
7. **Concurrency-Safe Budget & Cap Locking**: `BenefitsService.approveRequest` and `cancelRequest` lock rows in consistent order (`Budget` → `WorkshopSupportLimit` → `BenefitRequest`) via `SELECT ... FOR UPDATE` and check `IdempotencyRecord` inside the same transaction so concurrent retries serialize safely.
8. **N2V Scoring Rubric (v1.0)**: Server-computed `(35N + 25U + 20B + 15C + 5H) / 5` with integer inputs 1–5, neutral `3` history for first-time applicants, and priority bands `HIGH` (80–100), `STANDARD` (60–79.9), `LOW` (<60). Sales volume and brand exclusivity are never used.
