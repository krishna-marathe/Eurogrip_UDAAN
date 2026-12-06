# Authentication & Security Controls (Phase 10)

## Session & Cookie Architecture
- **Session Persistence:** `POST /api/v1/auth/login` creates a PostgreSQL `Session` row (`tokenHash` = SHA-256 of signed JWT, `8h` expiry) and sets `udaan_session` with `HttpOnly`, `SameSite=Lax`, `Path=/`, and `Secure` (`NODE_ENV=production`).
- **Demo Auth Guard:** `AuthService.onModuleInit()` throws fatally if `NODE_ENV=production` and `DEMO_AUTH_ENABLED=true`. Production frontend (`VITE_DEMO_AUTH_ENABLED !== 'true'`) never calls `/auth/demo-accounts` or displays demo quick-fill lists.
- **CSRF & CORS:** `OriginCsrfMiddleware` validates browser origins on state-changing requests, and `CORS_ORIGIN` restricts cross-origin requests to the deployed frontend domain.
- **PWA Safety:** Service Worker (`udaan-static-v1`, `udaan-learning-v1`) caches only static assets and the non-private `/api/v1/learning/modules` catalog; auth, PII, workshop, and referral responses are never cached.

## External Service Dependencies & Production Gates
- **Email Delivery Provider (`EmailDeliveryService`):** No external SMTP/email provider is purchased or configured in this competition prototype. `EmailDeliveryService.isConfigured()` returns `false`, never simulates email delivery, and never logs raw tokens.
- **Controlled Registration Gate:** When `NODE_ENV=production` and no email provider is configured, `PUBLIC_REGISTRATION_ENABLED` defaults to disabled (`503 Service Unavailable`) unless explicitly enabled for controlled testing.
- **Distributed Rate Limiting:** Process-local IP maps are supplemented by PostgreSQL-backed checks (`AuthToken` creation count per user and `AuditLog` registration spike count), though a dedicated Redis store is recommended before unrestricted public traffic.
