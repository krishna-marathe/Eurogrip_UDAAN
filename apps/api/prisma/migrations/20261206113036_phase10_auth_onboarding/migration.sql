-- CreateEnum
CREATE TYPE "AuthTokenType" AS ENUM ('EMAIL_VERIFICATION', 'PASSWORD_RESET');

-- CreateEnum
CREATE TYPE "OnboardingTrack" AS ENUM ('MECHANIC_WORKSHOP', 'DEALER_PARTNERSHIP');

-- CreateEnum
CREATE TYPE "OnboardingApplicationStatus" AS ENUM ('PENDING_REVIEW', 'CORRECTION_REQUIRED', 'APPROVED', 'REJECTED');

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "closedAt" TIMESTAMPTZ(6),
ADD COLUMN     "emailVerifiedAt" TIMESTAMPTZ(6),
ADD COLUMN     "isTestAccount" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "termsAcceptedAt" TIMESTAMPTZ(6);

-- CreateTable
CREATE TABLE "AuthToken" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "type" "AuthTokenType" NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMPTZ(6) NOT NULL,
    "usedAt" TIMESTAMPTZ(6),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuthToken_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OnboardingApplication" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "track" "OnboardingTrack" NOT NULL,
    "status" "OnboardingApplicationStatus" NOT NULL DEFAULT 'PENDING_REVIEW',
    "regionId" UUID NOT NULL,
    "clusterId" UUID,
    "businessName" TEXT NOT NULL,
    "ownerName" TEXT NOT NULL,
    "contactPhoneNormalized" TEXT,
    "workshopCategory" "WorkshopCategory",
    "stockingType" "StockingType",
    "locationTier" "LocationTier",
    "city" TEXT,
    "addressLine" TEXT,
    "notes" TEXT,
    "reviewNotes" TEXT,
    "reviewedById" UUID,
    "reviewedAt" TIMESTAMPTZ(6),
    "workshopId" UUID,
    "dealerHubId" UUID,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "OnboardingApplication_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "AuthToken_tokenHash_key" ON "AuthToken"("tokenHash");

-- CreateIndex
CREATE INDEX "AuthToken_userId_type_idx" ON "AuthToken"("userId", "type");

-- CreateIndex
CREATE UNIQUE INDEX "OnboardingApplication_workshopId_key" ON "OnboardingApplication"("workshopId");

-- CreateIndex
CREATE UNIQUE INDEX "OnboardingApplication_dealerHubId_key" ON "OnboardingApplication"("dealerHubId");

-- CreateIndex
CREATE INDEX "OnboardingApplication_userId_status_idx" ON "OnboardingApplication"("userId", "status");

-- CreateIndex
CREATE INDEX "OnboardingApplication_regionId_status_idx" ON "OnboardingApplication"("regionId", "status");

-- AddForeignKey
ALTER TABLE "AuthToken" ADD CONSTRAINT "AuthToken_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OnboardingApplication" ADD CONSTRAINT "OnboardingApplication_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OnboardingApplication" ADD CONSTRAINT "OnboardingApplication_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
