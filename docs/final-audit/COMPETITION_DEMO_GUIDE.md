# Competition Demo Guide (Final Audit Edition)

> **Prototype Disclosure:** Student competition prototype for Eurogrip × Unstop Case Study 4 using synthetic demonstration data and illustrative financial projections.

- **Live URL:** https://eurogrip-udaan-pl38.vercel.app
- **Health Check:** https://eurogrip-udaan.vercel.app/api/v1/health

1. **Public Experience (`/`, `/login`, `/register`):** Show `"Mechanic ki tarakki, Eurogrip par bharosa."`, EN/HI/MR switching, clean sign-in (no demo quick-fill panel in production), and restricted registration notice.
2. **Mechanic Mobile (`mech_pune_ns` at `/m`, 390×844):** Growth Passport (`UDN-MH-PNQ-0001`), Functional Support Catalog, Learning Center, Tyre Health (brand-neutral), and Referral QR (`/r/:token` with `no-store` / `no-referrer`).
3. **Field, Regional & Territory Isolation (`field_pune`, `admin_mh`, `admin_ka`):** N2V scoring (`0–100`), atomic budget reservation, and `admin_ka` cross-territory `403` isolation.
4. **Dealer, Distributor & National Intelligence (`dealer_pune`, `dist_mh`, `admin_national`):** Handover verification, DealerBridge attribution, DiD pilot evaluation, 10k-workshop financial simulator, and Fraud Control Center (`/admin/intelligence`).
