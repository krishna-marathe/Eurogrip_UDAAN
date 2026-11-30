# Udaan repository rules for coding agents

Read PROJECT_BLUEPRINT.md before planning or editing. It is the authoritative proposed scope. Read docs/progress.md and docs/decisions.md if present. The project is a student competition prototype; do not claim Eurogrip endorsement, real sales, official certification or live integration. Use synthetic seed data, clearly labelled, and separate measured operational data from assumptions.

## Workflow
- Plan first, one approved phase at a time. Inspect existing code before changing it. Preserve unrelated working code and tests. Do not start a later phase automatically.
- Use npm workspaces, React/TypeScript/Vite, NestJS, Prisma and PostgreSQL; choose mutually compatible versions, pin lockfile, document Node version and Windows setup. Prefer small, clear, testable modules; no microservices, unnecessary AI or extra providers.
- Implement real persistence and server-side business logic, not fake buttons or hardcoded dashboard data. UI must expose clear loading/error/empty/success/permission states.
- Keep security and money invariants in the backend. Role + territory + resource ownership checks, exact currency, transaction-safe budget allocation, idempotent approval and redemption, audit events, independent review, explicit transitions. Never use sales quotas for equipment or skill eligibility. No mandatory app installation, inventory purchase or customer account. No reward for unsafe tyre diagnosis or unnecessary replacements.
- No real PII, secrets, API keys or external messages in demo. Demo auth strictly local/non-production. No paid services, destructive operations, public deployments or Git pushes without explicit approval. Never expose `.env` values. Use `.env.example` with placeholders.
- User-facing style: polished, accessible, consistent, mobile-first mechanic screens, EN/HI/MR core translations, no excessive animations or fake performance claims. Do not cache private data in PWA. Clearly label mocks and demo metrics.
- Every phase: run relevant lint/typecheck/build/unit/integration tests; run browser smoke checks if available. Do not fabricate passing results. If blocked, report what was actually run and exact error. Keep docs/progress.md current with changes, commands, tests, deviations and remaining work. Provide a concise walkthrough and stop for review.
