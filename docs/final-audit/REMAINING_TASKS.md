# Remaining Tasks (Ranked P0–P3)

## P0 — Security, Data Integrity or Deployment Blockers
1. **Manual Inbox Confirmation & Live Invitation/Recovery Completion:** Confirm receipt of the Resend invitation email at `RESEND_TEST_RECIPIENT`, open the `/invite/accept?token=...` link, set a personal password, verify login + `FIELD_REP` portal, and test password recovery/reset/session revocation. *(0 code changes; operator inbox check).*
2. **Confirm Dashboard Credential Rotation:** Confirm in **Neon Console** (`neondb` role password) and **Vercel Project Settings** (`JWT_SECRET`) that previously exposed credentials have been rotated. *(0 code changes; ~5 min dashboard check).*

## P1 — Essential Competition Functionality / Demo Blockers
- None blocking the controlled competition demonstration once P0-1 and P0-2 are confirmed (`PUBLIC_REGISTRATION_ENABLED=false` stays intentionally disabled until a verified custom domain is attached to Resend).

## P2 — Quick Professional Polish (Do Not Auto-Implement Without Approval)
1. **Native-Speaker Review of HI/MR Strings:** Review `apps/web/src/i18n/phase10Resources.ts` and `email-templates.ts` Hindi/Marathi copy (~1–2 hours).
2. **Vite Chunk Code-Splitting:** `vite build` reports a `1,142 kB` main JS chunk (`> 500 kB` warning); lazy-loading Recharts/portal views via `React.lazy` reduces initial mobile bundle size (~1–2 hours).
3. **Jest `ts-jest` JS Warning Cleanup:** Scope `apps/api/test/jest-e2e.json` `transform` to `^.+\\.ts$` to remove the `packages/shared/dist/*.js` `allowJs` warning (~10 min).

## P3 — Optional Future Roadmap
1. **Custom Domain DNS Verification in Resend:** Required only if unrestricted public self-registration (`PUBLIC_REGISTRATION_ENABLED=true`) is opened beyond controlled competition testing.
2. **Live Eurogrip ERP / DMS & Redis Rate-Limit Store:** Out of scope for competition prototype.
