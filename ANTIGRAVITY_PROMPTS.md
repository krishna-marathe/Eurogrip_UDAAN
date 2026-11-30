# Antigravity prompts — Eurogrip Udaan

Place PROJECT_BLUEPRINT.md and AGENTS.md in the root of a new workspace named eurogrip-udaan. Keep this file for phase prompts. Use Planning mode and request review before edits. Paste one prompt at a time; inspect the plan and approve only the intended scope. Do not blindly approve terminal or deployment permissions.

## Prompt 0 — Master context and implementation planning

You are the lead full-stack architect and implementation engineer for EUROGRIP UDAAN, a student competition prototype for Eurogrip × Unstop Case Study 4: scalable, cost-effective mechanic and puncture-shop advocacy in India's domestic two-wheeler tyre market.

Read PROJECT_BLUEPRINT.md and AGENTS.md in full. Treat them as the authoritative product and engineering requirements. Our solution is a mechanic growth partnership, not a generic cashback/points app. The three core innovations are personalized Growth Passport, transparent Needs-to-Value equipment allocation under a real budget, and dealer-led Influence Network supporting stocking and non-stocking workshops. Keep growth and advocacy records separate. Include recognition, procurement, fulfilment and impact analytics as described. Support voluntary, non-exclusive participation and brand-neutral tyre safety. Do not claim official Eurogrip partnership or real-world research results; all demo data is synthetic.

Use one responsive role-aware React + TypeScript + Vite web application with PWA capabilities, NestJS modular monolith, Prisma/PostgreSQL, npm workspaces, Tailwind/shadcn UI, TanStack Query, React Router, Zod/Nest DTO validation, i18next, Recharts and Docker Compose. Introduce additional infrastructure only when needed. Do not build a separate native app or duplicate the existing Eurogrip platform. Mock authorized integrations behind adapters; no real credentials or production data. Keep full business logic on the server.

FIRST TASK: PLANNING ONLY. Inspect the workspace and available Node/npm/Git/Docker prerequisites without modifying app code or installing packages. Produce an implementation plan artifact including: (1) exact proposed repository tree and dependency strategy, (2) system/module architecture, (3) data model and migrations including money and idempotency invariants, (4) role/territory matrix and routes, (5) UI screen inventory and responsive design, (6) sequential implementation phases with dependencies, deliverables and tests, (7) seed/demo data and golden end-to-end journey, (8) local setup, security, integration assumptions and deployment boundaries, (9) open risks and decisions, and (10) Phase 1 detailed tasks and acceptance criteria. Identify any deviations from PROJECT_BLUEPRINT.md and explain them. If a required tool is unavailable, report the blocker and a safe alternative. Do not create application code, install dependencies, use paid services, make external calls or deploy. Stop after producing the plan and ask me to review it.

## Prompt 1 — Foundation (only after plan approval)

Implement ONLY Phase 1 — Foundation from the approved plan. Read AGENTS.md and PROJECT_BLUEPRINT.md and inspect current files first. Create npm workspaces, one React/Vite/TypeScript frontend with role-aware layouts, one NestJS API, Docker Compose PostgreSQL, Prisma initial migration/seed, health endpoint including DB connectivity, explicitly local demo authentication, server-side role/territory authorization foundations and route guards. Build polished but minimal landing/login and role shells for mechanic, dealer, distributor, field and admin; public referral route may be a clearly labelled placeholder until Phase 5. Use fake seed accounts, do not require paid services or live OTP. Add `.env.example`, `.gitignore`, README with exact Windows commands, API docs, unit/integration smoke tests and progress docs. No core benefit, procurement, referral or analytics implementation yet. Run lint, typecheck, build, migration, seed and relevant tests; smoke test login and protected route in browser if possible. Verify unauthorized roles are rejected by API. Report exact commands and results, blockers and file changes. Stop after Phase 1, do not begin Phase 2.

## Prompt 2 — Growth Passport

Implement ONLY Phase 2. Preserve foundation. Add persistent workshop/member/verification/assessment/passport schema and migration, dealer/field-assisted onboarding and scoped verification, stocking/non-stocking status, mechanic Influence ID, Growth Passport and mobile-friendly equipment assessment. Non-stockists join without purchase. Validate and audit identity, separate person/workshop, restrict cross-cluster access. Build real APIs/UI, seed test examples, test persistence after refresh and authorization. Run regression checks and update progress. Stop for review.

## Prompt 3 — Needs-to-Value and budget

Implement ONLY Phase 3. Add versioned benefit catalog, equipment request, scoring rubric and score breakdown, priority bands, review/approval/rejection/waitlist, annual cap, server-derived exact price, regional budget ledger and transactional reservations. Formula in blueprint; no sales input to eligibility. Implement PostgreSQL concurrency and idempotency safeguards, audit/outbox; test two ₹3,000 approvals against ₹5,000, duplicate retry, changed payload, unauthorized scope and invalid scoring. Build mechanic request tracking and regional review dashboard connected to API. Use local synthetic costs. Report test results and stop.

## Prompt 4 — Logistics

Implement ONLY Phase 4. Add procurement batching, supplier/order metadata, regional distributor receipts, dealer shipments, handover/acknowledgement, utilization review and correct financial state transitions. No real purchases. Verify inventory, cancellation, ledger reconciliation, authorized transitions and duplicate handover. Passport updates only after confirmed delivery. Use minimal functional distributor/dealer UI; optional advanced inventory features deferred. Run end-to-end benefit flow and regression tests. Stop.

## Prompt 5 — Influence Network

Implement ONLY Phase 5. Create secure expiring referral tokens separate from permanent Influence ID, working QR links, anonymous public customer route, seeded dealer proximity and timestamped availability confirmations, dealer sale submission, stocking authorized self-sale, independent verification, duplicate checks, single-use atomic redemption, fraud flags, audited reversal. No compulsory customer account, no fake live inventory, no product fitment claims without approved data. Test expired/invalid token, wrong seller, concurrent redemption, repeated invoice, reversal, cross-territory permissions. Build connected UI for mechanic/dealer/customer. Stop after tests.

## Prompt 6 — Analytics and controls

Implement ONLY Phase 6. Build data-driven national and regional dashboards, budget ledger, workshop segmentation, tool utilization, active/retention denominators, referrals vs verified purchases vs units, non-stocking contribution, fulfilment, audit/fraud review. Separate actual demo transactions, planning targets and simulated comparison-group measurements; never call attributed sales incremental. Include editable assumptions and exposure-aware financial model with base case and ramp-up scenarios from blueprint. Validate aggregation against seed records and reversals, enforce scope. Run tests and stop.

## Prompt 7 — UI/UX, PWA, engagement

Implement ONLY Phase 7. Polish consistent design system and responsive layouts; test mechanic at 360px, tablet and desktop admin. Add EN/HI/MR core flows, accessible labels/focus, PWA manifest/service worker, safe IndexedDB drafts with idempotent retries, no private cache, logout clearing. Add minimal recognition/support flows independent of sales, brand-neutral inspection information; optional notifications use mocks. Test offline draft/online sync, mobile/desktop browser journeys and accessibility. Stop.

## Prompt 8 — Release readiness and demonstration

Implement ONLY Phase 8. Audit all completed phases against blueprint and acceptance gates. Run clean dev setup, migrations/seed, typecheck/lint/build, full unit/integration/E2E including budget concurrency, duplicate sale, role scope and reversal. Create demo script and screenshots from real browser test where available. Update README and progress, list actual blockers and known limitations, and distinguish local demo from production. Do not deploy publicly, send external messages, push or spend money without my explicit authorization. Stop with a final implementation report.
