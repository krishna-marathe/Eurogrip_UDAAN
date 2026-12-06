# Architecture Overview

Eurogrip Udaan is structured as an **npm workspaces modular monolith**:

- `packages/shared`: Pure TypeScript domain enums, INR paise formatting helpers, and the deterministic Needs-to-Value (`calculateN2VScore`) engine.
- `apps/api`: NestJS 11 REST API (`/api/v1`) with Prisma 6 ORM, PostgreSQL 16, Swagger/OpenAPI (`/api/docs`), `HttpOnly` cookie sessions, and 3-layer server-side authorization (`AuthGuard` + `RolesGuard` + `ScopeService`).
- `apps/web`: Unified responsive React 18 + Vite + Tailwind CSS PWA with role-aware layouts (`PublicLayout`, `MobileMechanicLayout`, `DesktopPortalLayout`), Recharts-powered Intelligence Center (`/regional/intelligence`, `/admin/intelligence`), `i18next` (`en`, `hi`, `mr`), and explicit Loading/Empty/Error/PermissionDenied states.
- `apps/api/src/intelligence`: Analytics, Difference-in-Differences (`calculateDiDImpact`), Financial Scenario Simulator, National GTM & Expansion Readiness Gates, Fraud Control Center, Phase 7 recurring engagement analytics, and sanitized CSV Report Export (`ReportExportAudit`).
- `apps/api/src/learning`, `recognition`, `tyre-health`, `support`: Non-sales competency learning, server-graded quizzes, authorized practical assessments, versioned Partner/Skilled/Expert recognition, public `/public/identity/:token`, brand-neutral tyre health checks, searchable KB, support tickets, and deduplicated notifications.
- `apps/api/src/auth` & `apps/api/src/onboarding`: Email/username authentication without silent >72-byte password truncation, `AuthToken` SHA-256 verification/recovery tokens, `EmailDeliveryService` interface (gated in production without an email provider), soft account closure, and role-based mechanic/dealer onboarding (`OnboardingApplication`) with atomic `GrowthPassport` + `Influence ID` or `DealerHub` provisioning upon authorized regional approval.
