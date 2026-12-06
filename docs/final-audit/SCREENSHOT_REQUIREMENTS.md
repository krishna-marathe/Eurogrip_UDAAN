# Screenshot Requirements & Manual Dashboard Verification

## 1. Automated Sanitized Screenshots Captured (`docs/final-audit/screenshots/`)
- `01-landing.png` — Public Landing Page
- `02-login.png` — Production Login Page (no demo account panel)
- `03-register-restricted.png` — Registration Page with localized restriction banner
- `04-mechanic-mobile.png` — Mechanic Mobile Dashboard (`390×844`)
- `05-growth-passport.png` — Growth Passport (`UDN-MH-PNQ-0001`)
- `06-dealer-portal.png` — Dealer Hub Portal
- `07-field-portal.png` — Field Representative Portal
- `08-distributor-portal.png` — Distributor Logistics Portal
- `09-regional-portal.png` — Regional Admin Portal
- `10-national-intelligence.png` — National Intelligence Center

## 2. Manual Screenshots / Confirmations Required from Operator
Because local CLI does not have Vercel, Neon, or email-inbox access, please verify/provide:
1. **Resend Inbox Receipt:** Confirm receipt of the live invitation email sent to `RESEND_TEST_RECIPIENT` (and open the `/invite/accept?token=...` link in your browser without pasting the token or password into chat).
2. **Vercel Project Settings (`apps/api` → Settings → Environment Variables):** Confirm `JWT_SECRET` was rotated and `DEMO_AUTH_ENABLED=false`, `PUBLIC_REGISTRATION_ENABLED=false`.
3. **Neon Console (`neondb` → Roles / Branches):** Confirm the previously exposed Neon DB role password was rotated and synchronized with Vercel + `.env.neon.local`.
