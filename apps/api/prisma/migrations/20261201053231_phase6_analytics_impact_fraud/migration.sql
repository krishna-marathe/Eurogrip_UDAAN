-- CreateEnum
CREATE TYPE "DataClassification" AS ENUM ('OPERATIONAL_DB', 'SYNTHETIC_DEMO', 'IMPORTED_PILOT', 'ESTIMATED_IMPACT', 'PLANNING_TARGET', 'SCENARIO_PROJECTION');

-- CreateEnum
CREATE TYPE "CohortGroupType" AS ENUM ('INTERVENTION', 'COMPARISON');

-- CreateEnum
CREATE TYPE "FraudCaseStatus" AS ENUM ('OPEN', 'UNDER_REVIEW', 'EVIDENCE_REQUIRED', 'RESOLVED', 'DISMISSED');

-- CreateTable
CREATE TABLE "ProgramTarget" (
    "id" UUID NOT NULL,
    "fiscalYear" TEXT NOT NULL,
    "stateCode" TEXT NOT NULL,
    "stateName" TEXT NOT NULL,
    "targetWorkshops" INTEGER NOT NULL,
    "targetDealerHubs" INTEGER NOT NULL,
    "plannedCostPaise" BIGINT NOT NULL,
    "classification" "DataClassification" NOT NULL DEFAULT 'PLANNING_TARGET',
    "notes" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProgramTarget_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProgramCohort" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "objective" TEXT NOT NULL,
    "observationMonths" INTEGER NOT NULL DEFAULT 6,
    "indicativeBudgetPaise" INTEGER NOT NULL,
    "classification" "DataClassification" NOT NULL DEFAULT 'SYNTHETIC_DEMO',
    "isDemoSeed" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProgramCohort_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CohortClusterAssignment" (
    "id" UUID NOT NULL,
    "cohortId" UUID NOT NULL,
    "clusterCode" TEXT NOT NULL,
    "clusterName" TEXT NOT NULL,
    "groupType" "CohortGroupType" NOT NULL,
    "assignedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CohortClusterAssignment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PilotObservation" (
    "id" UUID NOT NULL,
    "cohortId" UUID NOT NULL,
    "groupType" "CohortGroupType" NOT NULL,
    "periodType" TEXT NOT NULL,
    "workshopCount" INTEGER NOT NULL,
    "exposureMonths" DOUBLE PRECISION NOT NULL,
    "tyresSold" INTEGER NOT NULL,
    "recommendationOpportunities" INTEGER NOT NULL DEFAULT 0,
    "eurogripRecommendations" INTEGER NOT NULL DEFAULT 0,
    "source" TEXT NOT NULL,
    "classification" "DataClassification" NOT NULL DEFAULT 'SYNTHETIC_DEMO',
    "recordedById" UUID,
    "recordedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PilotObservation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FinancialScenario" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "createdById" UUID,
    "isDemoSeed" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "FinancialScenario_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FinancialScenarioVersion" (
    "id" UUID NOT NULL,
    "scenarioId" UUID NOT NULL,
    "version" INTEGER NOT NULL,
    "inputs" JSONB NOT NULL,
    "outputs" JSONB NOT NULL,
    "classification" "DataClassification" NOT NULL DEFAULT 'SCENARIO_PROJECTION',
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FinancialScenarioVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProgramCostObservation" (
    "id" UUID NOT NULL,
    "regionId" UUID,
    "fiscalYear" TEXT NOT NULL,
    "costCategory" TEXT NOT NULL,
    "amountPaise" INTEGER NOT NULL,
    "sourceRef" TEXT NOT NULL,
    "notes" TEXT,
    "recordedById" UUID NOT NULL,
    "recordedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProgramCostObservation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FraudReviewCase" (
    "id" UUID NOT NULL,
    "caseNumber" TEXT NOT NULL,
    "regionId" UUID NOT NULL,
    "workshopId" UUID,
    "purchaseId" UUID,
    "riskFlagId" UUID,
    "ruleId" TEXT NOT NULL,
    "ruleVersion" TEXT NOT NULL DEFAULT 'RULE-v1.0',
    "severity" "RiskFlagSeverity" NOT NULL,
    "summary" TEXT NOT NULL,
    "status" "FraudCaseStatus" NOT NULL DEFAULT 'OPEN',
    "assignedReviewerId" UUID,
    "subjectActorId" UUID,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "FraudReviewCase_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FraudReviewDecision" (
    "id" UUID NOT NULL,
    "caseId" UUID NOT NULL,
    "reviewerId" UUID NOT NULL,
    "decision" "FraudCaseStatus" NOT NULL,
    "notes" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FraudReviewDecision_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReportExportAudit" (
    "id" UUID NOT NULL,
    "actorId" UUID NOT NULL,
    "reportType" TEXT NOT NULL,
    "filters" JSONB NOT NULL,
    "rowCount" INTEGER NOT NULL,
    "classification" "DataClassification" NOT NULL,
    "exportedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ReportExportAudit_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ProgramTarget_fiscalYear_stateCode_key" ON "ProgramTarget"("fiscalYear", "stateCode");

-- CreateIndex
CREATE UNIQUE INDEX "ProgramCohort_code_key" ON "ProgramCohort"("code");

-- CreateIndex
CREATE UNIQUE INDEX "CohortClusterAssignment_cohortId_clusterCode_key" ON "CohortClusterAssignment"("cohortId", "clusterCode");

-- CreateIndex
CREATE INDEX "PilotObservation_cohortId_groupType_periodType_idx" ON "PilotObservation"("cohortId", "groupType", "periodType");

-- CreateIndex
CREATE UNIQUE INDEX "FinancialScenarioVersion_scenarioId_version_key" ON "FinancialScenarioVersion"("scenarioId", "version");

-- CreateIndex
CREATE UNIQUE INDEX "FraudReviewCase_caseNumber_key" ON "FraudReviewCase"("caseNumber");

-- CreateIndex
CREATE INDEX "FraudReviewCase_regionId_status_idx" ON "FraudReviewCase"("regionId", "status");

-- CreateIndex
CREATE INDEX "FraudReviewCase_status_severity_idx" ON "FraudReviewCase"("status", "severity");

-- CreateIndex
CREATE INDEX "FraudReviewDecision_caseId_createdAt_idx" ON "FraudReviewDecision"("caseId", "createdAt");

-- AddForeignKey
ALTER TABLE "CohortClusterAssignment" ADD CONSTRAINT "CohortClusterAssignment_cohortId_fkey" FOREIGN KEY ("cohortId") REFERENCES "ProgramCohort"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PilotObservation" ADD CONSTRAINT "PilotObservation_cohortId_fkey" FOREIGN KEY ("cohortId") REFERENCES "ProgramCohort"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinancialScenarioVersion" ADD CONSTRAINT "FinancialScenarioVersion_scenarioId_fkey" FOREIGN KEY ("scenarioId") REFERENCES "FinancialScenario"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FraudReviewDecision" ADD CONSTRAINT "FraudReviewDecision_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "FraudReviewCase"("id") ON DELETE CASCADE ON UPDATE CASCADE;
