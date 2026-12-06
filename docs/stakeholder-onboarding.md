# Stakeholder Onboarding & Role Provisioning

## Public Onboarding Pathways (`/onboarding`)

Newly registered accounts start unprivileged (`roleAssignments: []`) and can only access `/onboarding` and `/account` until approved.

1. **Mechanic / Puncture Shop (`POST /api/v1/onboarding/mechanic`):**
   - Applicant submits workshop profile, `WorkshopCategory`, `StockingType`, `LocationTier`, `Region`/`Cluster`, city, and address.
   - Authorized `FIELD_REP` (cluster), `REGIONAL_ADMIN` (region), or `NATIONAL_ADMIN` reviews via `/regional/applications`, `/field/applications`, or `/admin/applications`.
   - On `APPROVE`, the backend locks the `Region` row (`FOR UPDATE`), generates a unique permanent `Influence ID` (`UDN-<REGION>-<CLUSTER>-<SEQ>`), and atomically creates `Workshop`, `WorkshopMember`, `GrowthPassport` (`Partner`), `Consent`, `WorkshopVerification`, and `RoleAssignment(MECHANIC, WORKSHOP)`.
2. **Dealer Partnership (`POST /api/v1/onboarding/dealer`):**
   - Applicant submits dealer business details and territory.
   - Only `REGIONAL_ADMIN` (matching region) or `NATIONAL_ADMIN` can approve.
   - On `APPROVE`, the backend atomically creates `DealerHub` and `RoleAssignment(DEALER, DEALER_HUB)`.

## Safeguards & Staff Provisioning
- **Self-Approval Prevention:** `OnboardingService.reviewApplication()` throws `403 Forbidden` if `application.userId === actor.id`.
- **Duplicate Prevention:** Rejects duplicate active/approved applications or users already linked to a `WorkshopMember` (`409 Conflict`).
- **Correction & Rejection:** Supports `REQUEST_CORRECTION` (allowing applicant resubmission) and terminal `REJECT`.
- **Privileged Roles:** `FIELD_REP`, `DISTRIBUTOR`, and `REGIONAL_ADMIN` can only be provisioned by an authorized `NATIONAL_ADMIN` (`POST /api/v1/admin/invitations/provision`). `NATIONAL_ADMIN` is never obtainable via public registration or onboarding.
