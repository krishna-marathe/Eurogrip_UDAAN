# Eurogrip Udaan — PWA & Safe Offline Drafts

## Service Worker Security (`apps/web/public/sw.js`)
- **Strict Allowlist**: Only caches static app shell (`/`, `/index.html`, `/offline.html`, `/manifest.webmanifest`, `/icons/*`, `/assets/*`) and approved static learning curriculum (`GET /api/v1/learning/modules`).
- **Network-Only**: All `/api/v1/auth/*`, `/api/v1/budgets*`, `/api/v1/benefits*`, `/api/v1/procurement*`, `/api/v1/purchases*`, `/api/v1/referrals*`, `/api/v1/public/*`, `/api/v1/analytics*`, `/api/v1/reports*`, `/api/v1/fraud*`, `/r/*`, and `/identity/*` bypass the service worker cache.

## Offline Drafts (`apps/web/src/lib/offlineDrafts.ts`)
- Stored in IndexedDB (`udaan-offline-drafts`) scoped strictly by `userId` and `workshopId`.
- Cleared automatically on logout (`AuthContext.logout()`) to protect shared devices.
- Uses `clientOperationId` for server-side idempotent deduplication (`TyreHealthCheck`, `SupportTicket`).
- Online connectivity is strictly required for financial approvals, procurement, referrals, purchase verification, and recognition issuance.
