# Synthetic Demo Accounts (Local Development / Test Only)

> **Never use demo credentials in production.** Local demo password is set via `DEMO_SEED_PASSWORD` (default placeholder in local seed: see `apps/api/prisma/seed.ts`).

| Role | Username | Scope |
|---|---|---|
| Non-Stocking Mechanic | `mech_pune_ns` | `UDN-MH-PNQ-0001` (Pune) |
| Stocking Mechanic | `mech_pune_s` | `UDN-MH-PNQ-0002` (Pune) |
| Dealer Hub (Pune) | `dealer_pune` | Pune Cluster (`HUB-MH-PNQ-01`) |
| Field Representative | `field_pune` | Pune Cluster |
| Distributor (MH) | `dist_mh` | Maharashtra (`DIST-MH-01`) |
| Regional Admin (MH) | `admin_mh` | Maharashtra Region |
| Regional Admin (KA) | `admin_ka` | Karnataka Region |
| National Admin | `admin_national` | National Scope |
