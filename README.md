# Eurogrip Udaan — Mechanic Growth & Advocacy Ecosystem

> **Student Competition Prototype** (Eurogrip × Unstop Case Study 4). Not an official Eurogrip system, endorsement, or live integration. All seeded accounts, workshops, budgets, and prices are synthetic demonstration data.

## Prerequisites (Windows PowerShell)

- **Node.js**: `v22+` LTS or `v24.7.0` (verified locally)
- **npm**: `10+` (`11.6.1` verified locally)
- **Docker Desktop**: Running (`28.5.1` verified locally)

## Quick Start

1. **Create local `.env` from template** (never commit `.env`):
   ```powershell
   Copy-Item .env.example .env
   ```
2. **Install dependencies**:
   ```powershell
   npm install
   ```
3. **Start PostgreSQL (Docker Compose, port `55432` by default to avoid local `5432` conflicts)**:
   ```powershell
   docker compose up -d
   ```
4. **Build shared package, run Prisma migrations, and seed synthetic demo data**:
   ```powershell
   npm run build --workspace=@udaan/shared
   npm run db:migrate
   npm run db:seed
   ```
5. **Run API and Web in separate PowerShell terminals**:
   ```powershell
   npm run dev:api
   ```
   ```powershell
   npm run dev:web
   ```
   - Web app: `http://localhost:5173`
   - API base: `http://localhost:4000/api/v1`
   - Swagger UI: `http://localhost:4000/api/docs`

## Synthetic Demo Accounts

Local demo password (from `apps/api/prisma/seed.ts`): `UdaanDemo!2026` (or `DEMO_SEED_PASSWORD` env var).

| Username | Role | Scope |
|---|---|---|
| `admin_national` | `NATIONAL_ADMIN` | National |
| `admin_mh` | `REGIONAL_ADMIN` | Maharashtra |
| `admin_ka` | `REGIONAL_ADMIN` | Karnataka |
| `dist_mh` | `DISTRIBUTOR` | Maharashtra |
| `dealer_pune` | `DEALER` | Pune Hub |
| `dealer_nashik` | `DEALER` | Nashik Hub |
| `field_pune` | `FIELD_REP` | Pune Cluster |
| `mech_pune_ns` | `MECHANIC` | Non-Stocking Workshop (`UDN-MH-PNQ-0001`) |
| `mech_pune_s` | `MECHANIC` | Stocking Workshop (`UDN-MH-PNQ-0002`) |

## Verification Commands

```powershell
npm run lint
npm run typecheck
npm run build
npm run test
npm run test:e2e --workspace=@udaan/api
```

To reset synthetic demo data:
```powershell
npm run db:reset:demo
```
