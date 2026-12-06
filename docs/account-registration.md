# Account Registration & Lifecycle

> **Student Competition Prototype Notice:**
> Public registration is gated in production (`PUBLIC_REGISTRATION_ENABLED=true` or an authorized email delivery provider is required). Independently registered test accounts are flagged `isTestAccount=true` (separate from `isDemoSeed=true` synthetic accounts).

## Registration Flow (`POST /api/v1/auth/register`)

1. **Minimal Data Collection:** Collects `displayName`, unique normalized `email`, `password` (10–512 chars), `confirmPassword`, `language` (`en` | `hi` | `mr`), and `termsAccepted: true`. Never requires Aadhaar, government IDs, payment details, or precise personal GPS.
2. **No Silent Password Truncation:** Passwords `<= 72` UTF-8 bytes are hashed directly with `bcrypt` (`10` rounds); passphrases `> 72` bytes are pre-hashed with SHA-256 before `bcrypt` (`sha256$<bcrypt>`).
3. **Unprivileged Initial State:** New accounts start with zero `roleAssignments`, `emailVerifiedAt: null`, `isDemoSeed: false`, and `NotificationPreference` defaults.
4. **Rate Limiting & Duplicate Prevention:** Enforces per-IP rate limits plus a PostgreSQL-backed registration spike check (`AuditLog` count in the last 60 seconds). Duplicate normalized emails return `409 Conflict` without leaking account metadata.

## Verification, Recovery & Account Closure

- **Email Verification (`POST /api/v1/auth/verify-email`):** Validates single-use 256-bit cryptographic tokens stored as `SHA-256` hashes in `AuthToken` (`24h` expiry).
- **Password Recovery (`POST /api/v1/auth/forgot-password` & `POST /api/v1/auth/reset-password`):** Anti-enumeration `200 OK` response, `1h` single-use hashed token, and automatic revocation of all active `Session` records on password reset.
- **Account Settings (`/account`):** Supports updating `displayName`, `language`, `NotificationPreference`, changing password (`POST /api/v1/auth/change-password`), listing/revoking active sessions (`GET/DELETE /api/v1/auth/sessions`), and soft account closure (`POST /api/v1/users/me/close`) while preserving financial ledgers and audit logs.
