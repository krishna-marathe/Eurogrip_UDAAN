-- CreateEnum
CREATE TYPE "BenefitRequestStatus" AS ENUM ('DRAFT', 'SUBMITTED', 'UNDER_REVIEW', 'APPROVED', 'WAITLISTED', 'REJECTED', 'ORDERED', 'IN_TRANSIT', 'AT_DEALER', 'DELIVERED', 'UTILIZATION_REVIEWED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "N2VPriorityBand" AS ENUM ('HIGH', 'STANDARD', 'LOW');

-- CreateEnum
CREATE TYPE "BudgetReservationStatus" AS ENUM ('RESERVED', 'COMMITTED', 'RELEASED', 'SPENT');

-- CreateEnum
CREATE TYPE "BudgetLedgerEventType" AS ENUM ('ALLOCATE', 'RESERVE', 'COMMIT', 'SPEND', 'RELEASE', 'ADJUST');

-- CreateEnum
CREATE TYPE "SupportCapTier" AS ENUM ('ESSENTIAL', 'GROWTH', 'ADVANCED');

-- CreateTable
CREATE TABLE "BenefitCatalogItem" (
    "id" UUID NOT NULL,
    "sku" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "equipmentItemId" UUID,
    "currentVersion" INTEGER NOT NULL DEFAULT 1,
    "unitPricePaise" INTEGER NOT NULL,
    "eligibilityNotes" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "isDemoSeed" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "BenefitCatalogItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BenefitCatalogVersion" (
    "id" UUID NOT NULL,
    "catalogItemId" UUID NOT NULL,
    "version" INTEGER NOT NULL,
    "unitPricePaise" INTEGER NOT NULL,
    "effectiveFrom" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "notes" TEXT,

    CONSTRAINT "BenefitCatalogVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Budget" (
    "id" UUID NOT NULL,
    "regionId" UUID NOT NULL,
    "fiscalYear" TEXT NOT NULL,
    "category" TEXT NOT NULL DEFAULT 'EQUIPMENT_SUPPORT',
    "allocatedPaise" INTEGER NOT NULL,
    "reservedPaise" INTEGER NOT NULL DEFAULT 0,
    "committedPaise" INTEGER NOT NULL DEFAULT 0,
    "spentPaise" INTEGER NOT NULL DEFAULT 0,
    "isDemoSeed" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "Budget_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WorkshopSupportLimit" (
    "id" UUID NOT NULL,
    "workshopId" UUID NOT NULL,
    "fiscalYear" TEXT NOT NULL,
    "capTier" "SupportCapTier" NOT NULL DEFAULT 'GROWTH',
    "annualCapPaise" INTEGER NOT NULL,
    "usedPaise" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "WorkshopSupportLimit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BenefitRequest" (
    "id" UUID NOT NULL,
    "workshopId" UUID NOT NULL,
    "catalogItemId" UUID NOT NULL,
    "catalogVersion" INTEGER NOT NULL,
    "requestedUnitPricePaise" INTEGER NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "requestedTotalPaise" INTEGER NOT NULL,
    "linkedEquipmentId" UUID,
    "reason" TEXT NOT NULL,
    "expectedUtilization" TEXT NOT NULL,
    "expectedBenefit" TEXT NOT NULL,
    "observations" TEXT,
    "status" "BenefitRequestStatus" NOT NULL DEFAULT 'SUBMITTED',
    "statusReason" TEXT,
    "submittedById" UUID NOT NULL,
    "reviewedById" UUID,
    "approvedById" UUID,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "BenefitRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NeedAssessment" (
    "id" UUID NOT NULL,
    "benefitRequestId" UUID NOT NULL,
    "workshopAssessmentId" UUID,
    "assessorId" UUID NOT NULL,
    "need" INTEGER NOT NULL,
    "utilization" INTEGER NOT NULL,
    "businessImpact" INTEGER NOT NULL,
    "costEffectiveness" INTEGER NOT NULL,
    "priorHistory" INTEGER NOT NULL,
    "computedScore" DOUBLE PRECISION NOT NULL,
    "priorityBand" "N2VPriorityBand" NOT NULL,
    "ruleVersion" TEXT NOT NULL DEFAULT 'N2V-v1.0',
    "rationale" TEXT NOT NULL,
    "overrideReason" TEXT,
    "isLatest" BOOLEAN NOT NULL DEFAULT true,
    "assessedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "NeedAssessment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BenefitAllocation" (
    "id" UUID NOT NULL,
    "benefitRequestId" UUID NOT NULL,
    "workshopId" UUID NOT NULL,
    "catalogItemId" UUID NOT NULL,
    "catalogVersion" INTEGER NOT NULL,
    "unitPricePaise" INTEGER NOT NULL,
    "quantity" INTEGER NOT NULL,
    "approvedTotalPaise" INTEGER NOT NULL,
    "approvedById" UUID NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'AWAITING_PROCUREMENT',
    "approvedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BenefitAllocation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BudgetReservation" (
    "id" UUID NOT NULL,
    "budgetId" UUID NOT NULL,
    "allocationId" UUID NOT NULL,
    "amountPaise" INTEGER NOT NULL,
    "status" "BudgetReservationStatus" NOT NULL DEFAULT 'RESERVED',
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "releasedAt" TIMESTAMPTZ(6),

    CONSTRAINT "BudgetReservation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BudgetLedger" (
    "id" UUID NOT NULL,
    "budgetId" UUID NOT NULL,
    "eventType" "BudgetLedgerEventType" NOT NULL,
    "amountPaise" INTEGER NOT NULL,
    "balanceAfterPaise" INTEGER NOT NULL,
    "referenceType" TEXT NOT NULL,
    "referenceId" TEXT NOT NULL,
    "actorId" UUID NOT NULL,
    "notes" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BudgetLedger_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "BenefitCatalogItem_sku_key" ON "BenefitCatalogItem"("sku");

-- CreateIndex
CREATE INDEX "BenefitCatalogItem_isActive_category_idx" ON "BenefitCatalogItem"("isActive", "category");

-- CreateIndex
CREATE UNIQUE INDEX "BenefitCatalogVersion_catalogItemId_version_key" ON "BenefitCatalogVersion"("catalogItemId", "version");

-- CreateIndex
CREATE INDEX "Budget_regionId_idx" ON "Budget"("regionId");

-- CreateIndex
CREATE UNIQUE INDEX "Budget_regionId_fiscalYear_category_key" ON "Budget"("regionId", "fiscalYear", "category");

-- CreateIndex
CREATE UNIQUE INDEX "WorkshopSupportLimit_workshopId_fiscalYear_key" ON "WorkshopSupportLimit"("workshopId", "fiscalYear");

-- CreateIndex
CREATE INDEX "BenefitRequest_workshopId_status_idx" ON "BenefitRequest"("workshopId", "status");

-- CreateIndex
CREATE INDEX "BenefitRequest_status_createdAt_idx" ON "BenefitRequest"("status", "createdAt");

-- CreateIndex
CREATE INDEX "BenefitRequest_catalogItemId_idx" ON "BenefitRequest"("catalogItemId");

-- CreateIndex
CREATE INDEX "NeedAssessment_benefitRequestId_assessedAt_idx" ON "NeedAssessment"("benefitRequestId", "assessedAt");

-- CreateIndex
CREATE UNIQUE INDEX "BenefitAllocation_benefitRequestId_key" ON "BenefitAllocation"("benefitRequestId");

-- CreateIndex
CREATE INDEX "BenefitAllocation_workshopId_idx" ON "BenefitAllocation"("workshopId");

-- CreateIndex
CREATE UNIQUE INDEX "BudgetReservation_allocationId_key" ON "BudgetReservation"("allocationId");

-- CreateIndex
CREATE INDEX "BudgetReservation_budgetId_status_idx" ON "BudgetReservation"("budgetId", "status");

-- CreateIndex
CREATE INDEX "BudgetLedger_budgetId_createdAt_idx" ON "BudgetLedger"("budgetId", "createdAt");

-- AddForeignKey
ALTER TABLE "BenefitCatalogItem" ADD CONSTRAINT "BenefitCatalogItem_equipmentItemId_fkey" FOREIGN KEY ("equipmentItemId") REFERENCES "EquipmentItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BenefitCatalogVersion" ADD CONSTRAINT "BenefitCatalogVersion_catalogItemId_fkey" FOREIGN KEY ("catalogItemId") REFERENCES "BenefitCatalogItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Budget" ADD CONSTRAINT "Budget_regionId_fkey" FOREIGN KEY ("regionId") REFERENCES "Region"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkshopSupportLimit" ADD CONSTRAINT "WorkshopSupportLimit_workshopId_fkey" FOREIGN KEY ("workshopId") REFERENCES "Workshop"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BenefitRequest" ADD CONSTRAINT "BenefitRequest_workshopId_fkey" FOREIGN KEY ("workshopId") REFERENCES "Workshop"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BenefitRequest" ADD CONSTRAINT "BenefitRequest_catalogItemId_fkey" FOREIGN KEY ("catalogItemId") REFERENCES "BenefitCatalogItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BenefitRequest" ADD CONSTRAINT "BenefitRequest_linkedEquipmentId_fkey" FOREIGN KEY ("linkedEquipmentId") REFERENCES "WorkshopEquipment"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BenefitRequest" ADD CONSTRAINT "BenefitRequest_submittedById_fkey" FOREIGN KEY ("submittedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BenefitRequest" ADD CONSTRAINT "BenefitRequest_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BenefitRequest" ADD CONSTRAINT "BenefitRequest_approvedById_fkey" FOREIGN KEY ("approvedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NeedAssessment" ADD CONSTRAINT "NeedAssessment_benefitRequestId_fkey" FOREIGN KEY ("benefitRequestId") REFERENCES "BenefitRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NeedAssessment" ADD CONSTRAINT "NeedAssessment_workshopAssessmentId_fkey" FOREIGN KEY ("workshopAssessmentId") REFERENCES "WorkshopAssessment"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NeedAssessment" ADD CONSTRAINT "NeedAssessment_assessorId_fkey" FOREIGN KEY ("assessorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BenefitAllocation" ADD CONSTRAINT "BenefitAllocation_benefitRequestId_fkey" FOREIGN KEY ("benefitRequestId") REFERENCES "BenefitRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BenefitAllocation" ADD CONSTRAINT "BenefitAllocation_workshopId_fkey" FOREIGN KEY ("workshopId") REFERENCES "Workshop"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BenefitAllocation" ADD CONSTRAINT "BenefitAllocation_catalogItemId_fkey" FOREIGN KEY ("catalogItemId") REFERENCES "BenefitCatalogItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BenefitAllocation" ADD CONSTRAINT "BenefitAllocation_approvedById_fkey" FOREIGN KEY ("approvedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BudgetReservation" ADD CONSTRAINT "BudgetReservation_budgetId_fkey" FOREIGN KEY ("budgetId") REFERENCES "Budget"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BudgetReservation" ADD CONSTRAINT "BudgetReservation_allocationId_fkey" FOREIGN KEY ("allocationId") REFERENCES "BenefitAllocation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BudgetLedger" ADD CONSTRAINT "BudgetLedger_budgetId_fkey" FOREIGN KEY ("budgetId") REFERENCES "Budget"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BudgetLedger" ADD CONSTRAINT "BudgetLedger_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
