# Synthetic Pilot Data Manifest (`seed-pilot-data.ts`)

- **Script:** `apps/api/prisma/seed-pilot-data.ts` (`npm run db:seed:pilot --workspace=@udaan/api`)
- **Idempotency & Isolation:** Uses stable `PLT-*` codes and `pilot_mech_001..117` / `pilot_app_001..004` usernames; supports `--dry-run` and requires `HOSTED_PILOT_PROVISION=true` for non-local targets. Never deletes or truncates existing records.

## Target & Verified Local Totals (`udaan_test`)
- **Workshops:** `120` total (`3` existing + `117` new `PLT-*`), split `78` `NON_STOCKING` / `42` `STOCKING`, `108` `VERIFIED` + `12` `PENDING`, `84` meeting active-workshop criteria (`40` in `MH-NASHIK` so the activated `FIELD_REP` account has full territory data).
- **Dealer Hubs:** `12` total (`3` existing + `9` `PLT-HUB-*`) with `AuthorizedSeller` and `DealerProductAvailability`.
- **Equipment Support Requests:** `78` total (`12` `SUBMITTED`, `8` `UNDER_REVIEW`, `5` `APPROVED`, `5` `ORDERED`, `3` `IN_TRANSIT`, `3` `AT_DEALER`, `30` `DELIVERED`, `12` `UTILIZATION_REVIEWED`).
- **Trained Mechanics:** `65` (`LearningProgress` + `AssessmentAttempt` + `PracticalSkillAssessment` + `RecognitionAward` + `ProfessionalIdentityCard`).
- **Verified Attributed Tyre Units:** `96` (`32` verified `TyrePurchase`s × `3` units) + `6` `PENDING_VERIFICATION` purchases + `38` `Referral`s.
- **Pending Onboarding Applications:** `4` (`2` `MECHANIC_WORKSHOP`, `2` `DEALER_PARTNERSHIP`).
- **Budget Augmentation:** `MH` `+₹45,000` (`+4,500,000` paise), `KA` `+₹30,000` (`+3,000,000` paise) via auditable `BudgetLedger` `ADJUST` entries.
