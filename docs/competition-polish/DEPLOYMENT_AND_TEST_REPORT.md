# Deployment & Test Report (Competition Polish)

## Local Verification Status
- `seed-pilot-data.ts --dry-run` (against both `udaan_test` and read-only Neon `neondb`): Passed.
- `seed-pilot-data.ts` Run 1 + Run 2 (idempotency) + Budget Reconciliation on `udaan_test`: Passed (`120` workshops: `78` non-stocking / `42` stocking, `12` dealer hubs, `78` requests, `65` trained mechanics, `96` verified attributed units, `BUDGET_RECONCILIATION=OK`).
- `npm run lint`: Passed (`eslint .`, 0 errors).
- `npm run typecheck`: Passed (`@udaan/shared`, `@udaan/api`, `@udaan/web` — fixed 6 enum type mismatches in `seed-pilot-data.ts`).
- `npm run build`: Passed (`@udaan/shared`, `@udaan/api`, `@udaan/web`).
- `npm run test`: Passed (`@udaan/shared`: 2 files / 11 tests; `@udaan/api`: 3 suites / 8 tests; `@udaan/web`: 1 file / 1 test).
- `npm run test:e2e --workspace=@udaan/api`: Passed (`8` suites / `11` tests on `udaan_test`).
- `npm run test:e2e:browser`: Passed (`8` Playwright specs on `udaan_browser_test`).
- Reference screenshots copied to `docs/competition-polish/screenshots/`; live hosted portal screenshots will be captured after explicit user approval of Neon pilot provisioning and Vercel deployment.

## Hosted Neon Execution Status
- **Pre-Provisioning Backup:** PostgreSQL 18.7 custom-format dump (`564` TOC entries verified via `pg_restore --list`) saved outside Git at `%USERPROFILE%\udaan-backups\neondb-pre-pilot-20261206-205205.dump`.
- **Target Verified:** `ep-billowing-star-bi0xxliq.c-5.ap-southeast-1.aws.neon.tech` / `neondb`.
- **Provisioning & Idempotency:** Executed `npm run db:seed:pilot --workspace=@udaan/api` with `HOSTED_PILOT_PROVISION=true`. Verified live counts: `120` workshops (`78` non-stocking / `42` stocking), `12` dealer hubs, `78` equipment requests (`12` submitted, `8` under review, `5` approved, `5` ordered, `3` in-transit, `3` at-dealer, `30` delivered, `12` utilization-reviewed), `65` trained mechanics (`COMPETENT`), `96` verified attributed tyre units, `40` workshops & `4` hubs in `MH-NASHIK` for the activated `FIELD_REP` account, non-negative inventory (`onHandQuantity: 10`), and reconciled budgets (`MH` allocated `5,000,000` / reserved `163,000` / committed `352,000` / spent `1,316,000` paise; `KA` allocated `3,400,000` paise).
