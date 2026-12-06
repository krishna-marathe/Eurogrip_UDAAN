# Data Integrity & Reconciliation Report

## 1. Budget Reconciliation (`udaan_test` Verified)
- **Maharashtra (`MH`, `FY2026-27`):** `allocated = 5,000,000` paise (`₹50,000`), `reserved = 163,000` (`sumRes = 163,000`), `committed = 352,000` (`sumCom = 352,000`), `spent = 1,316,000` (`sumSpt = 1,316,000`), `available = 3,169,000` paise (`₹31,690`).
- **Karnataka (`KA`, `FY2026-27`):** `allocated = 3,400,000` paise (`₹34,000`), `reserved = 0`, `committed = 0`, `spent = 0`, `available = 3,400,000` paise (`₹34,000`).
- **Result:** `BUDGET_RECONCILIATION=OK` (exact match between `Budget` columns, `BudgetReservation` sums, and `BudgetLedger` entries).

## 2. Field Representative Assignment Investigation
- **Root Cause:** The activated `FIELD_REP` account (`RESEND_TEST_RECIPIENT`) is scoped to `MH-NASHIK` (`cc36e602-0ea6-431a-bce8-d1ca0169faab`), which previously had `0` workshops in `seed.ts`.
- **Resolution:** `seed-pilot-data.ts` provisions `40` workshops, `4` dealer hubs, and pending N2V/onboarding records in `MH-NASHIK` without weakening RBAC or territory isolation.

## 3. Rollback & Preservation Strategy
- Existing `9` demo accounts, `3` baseline workshops (`UDN-*`), `2` budgets, and `2` referrals remain untouched.
- Pre-migration PostgreSQL 18 backup (`scratch/neon-pre-phase10-2.dump`) and stable `PLT-*` identifiers provide clean rollback paths.
