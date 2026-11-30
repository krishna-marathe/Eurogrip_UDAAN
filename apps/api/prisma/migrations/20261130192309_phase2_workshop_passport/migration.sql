-- CreateEnum
CREATE TYPE "WorkshopCategory" AS ENUM ('ROADSIDE_PUNCTURE_SHOP', 'INDEPENDENT_TWO_WHEELER_MECHANIC', 'TYRE_RETAILER_AND_FITTER', 'ESTABLISHED_MULTI_MECHANIC_WORKSHOP');

-- CreateEnum
CREATE TYPE "LocationTier" AS ENUM ('URBAN', 'SEMI_URBAN', 'RURAL');

-- CreateEnum
CREATE TYPE "EquipmentCondition" AS ENUM ('GOOD', 'WORN', 'MISSING', 'DAMAGED');

-- CreateEnum
CREATE TYPE "AssessmentType" AS ENUM ('BASELINE', 'FOLLOW_UP');

-- CreateEnum
CREATE TYPE "AssessmentSource" AS ENUM ('SELF_REPORTED', 'VERIFIED_FIELD');

-- AlterEnum
ALTER TYPE "VerificationStatus" ADD VALUE 'CORRECTION_REQUIRED';

-- AlterTable
ALTER TABLE "GrowthPassport" ADD COLUMN     "participationStatus" TEXT NOT NULL DEFAULT 'ACTIVE_PARTNER';

-- AlterTable
ALTER TABLE "Workshop" ADD COLUMN     "category" "WorkshopCategory" NOT NULL DEFAULT 'INDEPENDENT_TWO_WHEELER_MECHANIC',
ADD COLUMN     "contactPhoneNormalized" TEXT,
ADD COLUMN     "duplicateReason" TEXT,
ADD COLUMN     "latitude" DOUBLE PRECISION,
ADD COLUMN     "locationTier" "LocationTier" NOT NULL DEFAULT 'URBAN',
ADD COLUMN     "longitude" DOUBLE PRECISION,
ADD COLUMN     "normalizedName" TEXT,
ADD COLUMN     "onboardedById" UUID,
ADD COLUMN     "ownerName" TEXT,
ADD COLUMN     "preferredLanguage" TEXT NOT NULL DEFAULT 'en',
ADD COLUMN     "servicesOffered" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "workerCount" INTEGER NOT NULL DEFAULT 1;

-- CreateTable
CREATE TABLE "WorkshopVerification" (
    "id" UUID NOT NULL,
    "workshopId" UUID NOT NULL,
    "actorId" UUID NOT NULL,
    "decision" "VerificationStatus" NOT NULL,
    "reason" TEXT,
    "notes" TEXT,
    "checklist" JSONB,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WorkshopVerification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EquipmentItem" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "description" TEXT,
    "isDemoSeed" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EquipmentItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WorkshopEquipment" (
    "id" UUID NOT NULL,
    "workshopId" UUID NOT NULL,
    "equipmentItemId" UUID NOT NULL,
    "condition" "EquipmentCondition" NOT NULL DEFAULT 'GOOD',
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "isRequired" BOOLEAN NOT NULL DEFAULT false,
    "notes" TEXT,
    "source" "AssessmentSource" NOT NULL DEFAULT 'SELF_REPORTED',
    "recordedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "WorkshopEquipment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WorkshopAssessment" (
    "id" UUID NOT NULL,
    "workshopId" UUID NOT NULL,
    "assessorId" UUID NOT NULL,
    "assessmentType" "AssessmentType" NOT NULL DEFAULT 'BASELINE',
    "source" "AssessmentSource" NOT NULL DEFAULT 'VERIFIED_FIELD',
    "activitiesFrequency" JSONB NOT NULL,
    "capabilities" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "existingTools" JSONB NOT NULL,
    "missingTools" JSONB NOT NULL,
    "priorityRequirements" TEXT NOT NULL,
    "expectedBenefit" TEXT NOT NULL,
    "observations" TEXT,
    "assessedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WorkshopAssessment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Consent" (
    "id" UUID NOT NULL,
    "workshopId" UUID NOT NULL,
    "actorId" UUID NOT NULL,
    "consentType" TEXT NOT NULL,
    "accepted" BOOLEAN NOT NULL,
    "version" TEXT NOT NULL DEFAULT '1.0',
    "acceptedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Consent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "WorkshopVerification_workshopId_createdAt_idx" ON "WorkshopVerification"("workshopId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "EquipmentItem_code_key" ON "EquipmentItem"("code");

-- CreateIndex
CREATE INDEX "WorkshopEquipment_workshopId_idx" ON "WorkshopEquipment"("workshopId");

-- CreateIndex
CREATE UNIQUE INDEX "WorkshopEquipment_workshopId_equipmentItemId_isRequired_key" ON "WorkshopEquipment"("workshopId", "equipmentItemId", "isRequired");

-- CreateIndex
CREATE INDEX "WorkshopAssessment_workshopId_assessedAt_idx" ON "WorkshopAssessment"("workshopId", "assessedAt");

-- CreateIndex
CREATE INDEX "Consent_workshopId_idx" ON "Consent"("workshopId");

-- CreateIndex
CREATE INDEX "Workshop_contactPhoneNormalized_idx" ON "Workshop"("contactPhoneNormalized");

-- CreateIndex
CREATE INDEX "Workshop_normalizedName_idx" ON "Workshop"("normalizedName");

-- AddForeignKey
ALTER TABLE "WorkshopVerification" ADD CONSTRAINT "WorkshopVerification_workshopId_fkey" FOREIGN KEY ("workshopId") REFERENCES "Workshop"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkshopVerification" ADD CONSTRAINT "WorkshopVerification_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkshopEquipment" ADD CONSTRAINT "WorkshopEquipment_workshopId_fkey" FOREIGN KEY ("workshopId") REFERENCES "Workshop"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkshopEquipment" ADD CONSTRAINT "WorkshopEquipment_equipmentItemId_fkey" FOREIGN KEY ("equipmentItemId") REFERENCES "EquipmentItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkshopAssessment" ADD CONSTRAINT "WorkshopAssessment_workshopId_fkey" FOREIGN KEY ("workshopId") REFERENCES "Workshop"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkshopAssessment" ADD CONSTRAINT "WorkshopAssessment_assessorId_fkey" FOREIGN KEY ("assessorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Consent" ADD CONSTRAINT "Consent_workshopId_fkey" FOREIGN KEY ("workshopId") REFERENCES "Workshop"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Consent" ADD CONSTRAINT "Consent_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
