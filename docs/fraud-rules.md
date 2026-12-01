# Eurogrip Udaan — Fraud Control & Independent Review Rules

## Governance Principles
- All fraud signals are explainable, rule-based (`ruleId`), and scoped by region (`ScopeService`).
- Flagged cases never auto-penalize mechanics or auto-clawback funds without independent review.
- State transitions: `OPEN -> UNDER_REVIEW | EVIDENCE_REQUIRED | RESOLVED | DISMISSED`, recorded in `FraudReviewDecision` and `AuditLog`.
- CSV exports sanitize formula-injection prefixes (`=`, `+`, `-`, `@`, `\t`, `\r`) and log every export in `ReportExportAudit`.
