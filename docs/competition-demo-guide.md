# Eurogrip Udaan — Competition Demo Guide

> **Student Competition Prototype Notice (Eurogrip × Unstop Case Study 4):**
> All workshops, dealers, budgets, referrals, pilot observations, and financial simulator outputs in this demo are **synthetic demonstration data** and **illustrative projections** for competition evaluation — not actual Eurogrip commercial results.

**Live Application:** https://eurogrip-udaan-pl38.vercel.app  
**API Health Endpoint:** https://eurogrip-udaan.vercel.app/api/v1/health

---

## 1. Stakeholder Accounts (Synthetic Demo Dataset)

Sign in at `https://eurogrip-udaan-pl38.vercel.app/login` using the operator-configured `HOSTED_DEMO_PASSWORD` (stored securely outside Git in `.env.neon.local` — never commit or share publicly):

| Role | Username | Portal Route | Territory Scope |
|---|---|---|---|
| Mechanic (Non-Stocking) | `mech_pune_ns` | `/m` | Workshop `UDN-MH-PNQ-0001` (Pune) |
| Mechanic (Stocking) | `mech_pune_s` | `/m` | Workshop `UDN-MH-PNQ-0002` (Pune) |
| Dealer Hub | `dealer_pune` | `/dealer` | `HUB-PNQ-01` (Pune) |
| Field Representative | `field_pune` | `/field` | `MH-PNQ` Cluster |
| Distributor | `dist_mh` | `/distributor` | Maharashtra (`MH`) |
| Regional Admin (MH) | `admin_mh` | `/regional` | Maharashtra (`MH`) |
| Regional Admin (KA) | `admin_ka` | `/regional` | Karnataka (`KA`, isolation demo) |
| National Admin | `admin_national` | `/admin` | National (12 GTM states) |

---

## 2. Recommended 5-Minute Competition Walkthrough

1. **Account Creation & Onboarding (`/register`, `/onboarding`, `/account`):**
   - In local/controlled testing (`PUBLIC_REGISTRATION_ENABLED=true`), new users can register at `/register`, submit a Mechanic Workshop or Dealer Partnership application at `/onboarding`, and manage profile/password/sessions at `/account`.
   - In production without an external email provider, public registration is gated (`503`) and pre-provisioned synthetic stakeholder accounts remain active at `/login`.

2. **Mechanic Mobile Journey (`mech_pune_ns` at `/m`, 390×844 mobile view):**
   - Switch languages live (`EN` / `हिन्दी` / `मराठी`) using the header language selector.
   - Open **Growth Passport** (`/m/passport`) to view permanent `Influence ID` (`UDN-MH-PNQ-0001`), recognition tier, and **Printable Identity Card** (`/identity/:token`).
   - Open **Functional Support Catalog** (`/m/tools`) to inspect needs-based tool recommendations (decoupled from sales quotas).
   - Open **Learning Center** (`/m/learning`) and **Tyre Health** (`/m/tyre-health`) to show offline-ready drafts and brand-neutral observations.
   - Open **Refer** (`/m/refer`), generate a cryptographic 128-bit single-use Referral QR (`https://eurogrip-udaan-pl38.vercel.app/r/:token`), and open the anonymous customer page in an incognito tab (`Cache-Control: no-store`, `Referrer-Policy: no-referrer`).

2. **Field, Regional & Territory Isolation (`field_pune`, `admin_mh`, `admin_ka`):**
   - Inspect N2V scoring (`0–100`), workshop readiness, and regional budget envelopes on `/regional/budgets` and `/regional/requests`.
   - Switch to `admin_ka` to demonstrate backend territory isolation (`UDN-KA-BLR-0001` visible; Maharashtra workshops blocked with `403`).

3. **Dealer, Distributor & National Intelligence (`dealer_pune`, `dist_mh`, `admin_national`):**
   - Inspect DealerBridge referral attribution on `/dealer` and regional verification on `/regional/advocacy`.
   - Open `/admin` and `/admin/intelligence` as `admin_national` to walk through collective procurement, illustrative DiD pilot evaluation, the 10,000-workshop financial simulator (assumptions vs. synthetic seed data), and the Fraud Control Center.
