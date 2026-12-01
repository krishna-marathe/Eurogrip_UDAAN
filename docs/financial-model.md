# Eurogrip Udaan — Financial Feasibility & Scenario Simulator

## Core Formulas (`packages/shared/src/analytics/index.ts`)
- **Single-Year Mature Scenario (`calculateFinancialScenario`)**:
  - `activeWorkshops = round(enrolledWorkshops * activeParticipationRate)`
  - `incrementalTyres = round(activeWorkshops * incrementalTyresPerActive * exposureFactor)`
  - `totalCostPaise = enrolledWorkshops * variableCostPerEnrolledPaise + fixedCostPaise`
  - `netContributionPaise = incrementalContributionPaise - totalCostPaise`
  - `roiPercent = (netContributionPaise / totalCostPaise) * 100`
- **Budget Affordability (`calculateBudgetAffordability`)**:
  - At ₹1,000 Cr BU revenue, 1.75% GTM benchmark, and 20% Udaan share = **₹3.50 Cr** ceiling.
  - Subtracting ₹30 lakh fixed cost at ₹1,100 variable cost per workshop yields **29,090** affordable workshops.
- **3-Year National Rollout (`calculateThreeYearRollout`)**:
  - Compares **Full-Exposure** (`1,000 -> 10,000 -> 25,000` workshops) against **Gradual Onboarding Stress** (`500 -> 5,500 -> 17,500` average active base) against planned costs (`₹23L + ₹140L + ₹305L = ₹4.68 Cr`).
