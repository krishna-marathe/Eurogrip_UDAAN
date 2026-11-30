-- CreateEnum
CREATE TYPE "TyreVehicleCategory" AS ENUM ('SCOOTER', 'COMMUTER_MOTORCYCLE', 'SPORTS_MOTORCYCLE');

-- CreateEnum
CREATE TYPE "TyreConstruction" AS ENUM ('TUBELESS', 'TUBE_TYPE');

-- CreateEnum
CREATE TYPE "ReferralStatus" AS ENUM ('CREATED', 'PRESENTED', 'PURCHASE_SUBMITTED', 'UNDER_VERIFICATION', 'VERIFIED', 'EXPIRED', 'CANCELLED', 'CORRECTION_REQUIRED', 'REJECTED', 'REVERSED');

-- CreateEnum
CREATE TYPE "AvailabilityStatus" AS ENUM ('CONFIRMED_AVAILABLE', 'CONFIRMED_UNAVAILABLE', 'NOT_CONFIRMED', 'STALE');

-- CreateEnum
CREATE TYPE "FulfilmentStatus" AS ENUM ('REQUESTED', 'CONFIRMED', 'UNAVAILABLE', 'REDEEMED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "PurchaseSourceType" AS ENUM ('NON_STOCKING_REFERRAL', 'STOCKING_SELF_SALE');

-- CreateEnum
CREATE TYPE "PurchaseStatus" AS ENUM ('PENDING_VERIFICATION', 'CORRECTION_REQUIRED', 'VERIFIED', 'REJECTED', 'REVERSED');

-- CreateEnum
CREATE TYPE "AdvocacyEventType" AS ENUM ('REFERRAL_CREATED', 'PURCHASE_VERIFIED', 'PURCHASE_REVERSED');

-- CreateEnum
CREATE TYPE "RiskFlagSeverity" AS ENUM ('LOW', 'MEDIUM', 'HIGH');

-- CreateTable
CREATE TABLE "Product" (
    "id" UUID NOT NULL,
    "sku" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "vehicleCategory" "TyreVehicleCategory" NOT NULL,
    "tyreSize" TEXT NOT NULL,
    "position" TEXT NOT NULL,
    "construction" "TyreConstruction" NOT NULL,
    "indicativePricePaise" INTEGER NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "isEligibleForAdvocacy" BOOLEAN NOT NULL DEFAULT true,
    "isDemoSeed" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "Product_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuthorizedSeller" (
    "id" UUID NOT NULL,
    "sellerType" TEXT NOT NULL,
    "dealerHubId" UUID,
    "workshopId" UUID,
    "regionId" UUID NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "authorizedById" UUID,
    "authorizedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuthorizedSeller_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DealerProductAvailability" (
    "id" UUID NOT NULL,
    "dealerHubId" UUID NOT NULL,
    "productId" UUID NOT NULL,
    "status" "AvailabilityStatus" NOT NULL DEFAULT 'NOT_CONFIRMED',
    "confirmedById" UUID,
    "confirmedAt" TIMESTAMPTZ(6),
    "notes" TEXT,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "DealerProductAvailability_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Referral" (
    "id" UUID NOT NULL,
    "workshopId" UUID NOT NULL,
    "createdById" UUID NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "shortCode" TEXT NOT NULL,
    "vehicleCategory" "TyreVehicleCategory",
    "tyrePosition" TEXT,
    "requestedTyreSize" TEXT,
    "requestedProductId" UUID,
    "preferredDealerHubId" UUID,
    "status" "ReferralStatus" NOT NULL DEFAULT 'CREATED',
    "expiresAt" TIMESTAMPTZ(6) NOT NULL,
    "replacedById" UUID,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "Referral_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReferralEvent" (
    "id" UUID NOT NULL,
    "referralId" UUID NOT NULL,
    "eventType" TEXT NOT NULL,
    "actorId" UUID,
    "metadata" JSONB,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ReferralEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FulfilmentRequest" (
    "id" UUID NOT NULL,
    "referralId" UUID NOT NULL,
    "dealerHubId" UUID NOT NULL,
    "productId" UUID,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "availabilityStatus" "AvailabilityStatus" NOT NULL DEFAULT 'NOT_CONFIRMED',
    "fulfilmentStatus" "FulfilmentStatus" NOT NULL DEFAULT 'REQUESTED',
    "confirmedById" UUID,
    "confirmedAt" TIMESTAMPTZ(6),
    "notes" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "FulfilmentRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TyrePurchase" (
    "id" UUID NOT NULL,
    "sourceType" "PurchaseSourceType" NOT NULL,
    "workshopId" UUID NOT NULL,
    "sellerId" UUID NOT NULL,
    "referralId" UUID,
    "invoiceNumberRaw" TEXT NOT NULL,
    "invoiceNumberNormalized" TEXT NOT NULL,
    "financialYear" TEXT NOT NULL,
    "invoiceDate" TIMESTAMPTZ(6) NOT NULL,
    "totalAmountPaise" INTEGER NOT NULL,
    "totalTyreUnits" INTEGER NOT NULL,
    "status" "PurchaseStatus" NOT NULL DEFAULT 'PENDING_VERIFICATION',
    "submittedById" UUID NOT NULL,
    "evidenceRef" TEXT,
    "evidenceNotes" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "TyrePurchase_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TyrePurchaseItem" (
    "id" UUID NOT NULL,
    "purchaseId" UUID NOT NULL,
    "productId" UUID NOT NULL,
    "quantity" INTEGER NOT NULL,
    "unitPricePaise" INTEGER NOT NULL,
    "lineTotalPaise" INTEGER NOT NULL,

    CONSTRAINT "TyrePurchaseItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PurchaseVerification" (
    "id" UUID NOT NULL,
    "purchaseId" UUID NOT NULL,
    "reviewerId" UUID NOT NULL,
    "decision" "PurchaseStatus" NOT NULL,
    "reason" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PurchaseVerification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AdvocacyEvent" (
    "id" UUID NOT NULL,
    "workshopId" UUID NOT NULL,
    "sourceType" "PurchaseSourceType" NOT NULL,
    "eventType" "AdvocacyEventType" NOT NULL,
    "purchaseId" UUID,
    "referralId" UUID,
    "unitsDelta" INTEGER NOT NULL,
    "actorId" UUID NOT NULL,
    "notes" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AdvocacyEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PurchaseRiskFlag" (
    "id" UUID NOT NULL,
    "purchaseId" UUID,
    "workshopId" UUID,
    "flagCode" TEXT NOT NULL,
    "severity" "RiskFlagSeverity" NOT NULL,
    "description" TEXT NOT NULL,
    "isResolved" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PurchaseRiskFlag_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PurchaseReversal" (
    "id" UUID NOT NULL,
    "purchaseId" UUID NOT NULL,
    "reversedById" UUID NOT NULL,
    "reason" TEXT NOT NULL,
    "unitsReversed" INTEGER NOT NULL,
    "reversedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PurchaseReversal_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Product_sku_key" ON "Product"("sku");

-- CreateIndex
CREATE UNIQUE INDEX "AuthorizedSeller_dealerHubId_key" ON "AuthorizedSeller"("dealerHubId");

-- CreateIndex
CREATE UNIQUE INDEX "AuthorizedSeller_workshopId_key" ON "AuthorizedSeller"("workshopId");

-- CreateIndex
CREATE INDEX "AuthorizedSeller_regionId_isActive_idx" ON "AuthorizedSeller"("regionId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "DealerProductAvailability_dealerHubId_productId_key" ON "DealerProductAvailability"("dealerHubId", "productId");

-- CreateIndex
CREATE UNIQUE INDEX "Referral_tokenHash_key" ON "Referral"("tokenHash");

-- CreateIndex
CREATE UNIQUE INDEX "Referral_shortCode_key" ON "Referral"("shortCode");

-- CreateIndex
CREATE INDEX "Referral_workshopId_status_idx" ON "Referral"("workshopId", "status");

-- CreateIndex
CREATE INDEX "Referral_expiresAt_idx" ON "Referral"("expiresAt");

-- CreateIndex
CREATE INDEX "ReferralEvent_referralId_createdAt_idx" ON "ReferralEvent"("referralId", "createdAt");

-- CreateIndex
CREATE INDEX "FulfilmentRequest_dealerHubId_fulfilmentStatus_idx" ON "FulfilmentRequest"("dealerHubId", "fulfilmentStatus");

-- CreateIndex
CREATE INDEX "FulfilmentRequest_referralId_idx" ON "FulfilmentRequest"("referralId");

-- CreateIndex
CREATE UNIQUE INDEX "TyrePurchase_referralId_key" ON "TyrePurchase"("referralId");

-- CreateIndex
CREATE INDEX "TyrePurchase_workshopId_status_idx" ON "TyrePurchase"("workshopId", "status");

-- CreateIndex
CREATE INDEX "TyrePurchase_status_createdAt_idx" ON "TyrePurchase"("status", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "TyrePurchase_sellerId_invoiceNumberNormalized_financialYear_key" ON "TyrePurchase"("sellerId", "invoiceNumberNormalized", "financialYear");

-- CreateIndex
CREATE INDEX "PurchaseVerification_purchaseId_createdAt_idx" ON "PurchaseVerification"("purchaseId", "createdAt");

-- CreateIndex
CREATE INDEX "AdvocacyEvent_workshopId_createdAt_idx" ON "AdvocacyEvent"("workshopId", "createdAt");

-- CreateIndex
CREATE INDEX "PurchaseRiskFlag_isResolved_severity_idx" ON "PurchaseRiskFlag"("isResolved", "severity");

-- CreateIndex
CREATE UNIQUE INDEX "PurchaseReversal_purchaseId_key" ON "PurchaseReversal"("purchaseId");

-- AddForeignKey
ALTER TABLE "AuthorizedSeller" ADD CONSTRAINT "AuthorizedSeller_dealerHubId_fkey" FOREIGN KEY ("dealerHubId") REFERENCES "DealerHub"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuthorizedSeller" ADD CONSTRAINT "AuthorizedSeller_workshopId_fkey" FOREIGN KEY ("workshopId") REFERENCES "Workshop"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DealerProductAvailability" ADD CONSTRAINT "DealerProductAvailability_dealerHubId_fkey" FOREIGN KEY ("dealerHubId") REFERENCES "DealerHub"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DealerProductAvailability" ADD CONSTRAINT "DealerProductAvailability_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Referral" ADD CONSTRAINT "Referral_workshopId_fkey" FOREIGN KEY ("workshopId") REFERENCES "Workshop"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReferralEvent" ADD CONSTRAINT "ReferralEvent_referralId_fkey" FOREIGN KEY ("referralId") REFERENCES "Referral"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FulfilmentRequest" ADD CONSTRAINT "FulfilmentRequest_referralId_fkey" FOREIGN KEY ("referralId") REFERENCES "Referral"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FulfilmentRequest" ADD CONSTRAINT "FulfilmentRequest_dealerHubId_fkey" FOREIGN KEY ("dealerHubId") REFERENCES "DealerHub"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TyrePurchase" ADD CONSTRAINT "TyrePurchase_workshopId_fkey" FOREIGN KEY ("workshopId") REFERENCES "Workshop"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TyrePurchase" ADD CONSTRAINT "TyrePurchase_sellerId_fkey" FOREIGN KEY ("sellerId") REFERENCES "AuthorizedSeller"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TyrePurchase" ADD CONSTRAINT "TyrePurchase_referralId_fkey" FOREIGN KEY ("referralId") REFERENCES "Referral"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TyrePurchaseItem" ADD CONSTRAINT "TyrePurchaseItem_purchaseId_fkey" FOREIGN KEY ("purchaseId") REFERENCES "TyrePurchase"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TyrePurchaseItem" ADD CONSTRAINT "TyrePurchaseItem_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PurchaseVerification" ADD CONSTRAINT "PurchaseVerification_purchaseId_fkey" FOREIGN KEY ("purchaseId") REFERENCES "TyrePurchase"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AdvocacyEvent" ADD CONSTRAINT "AdvocacyEvent_workshopId_fkey" FOREIGN KEY ("workshopId") REFERENCES "Workshop"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PurchaseReversal" ADD CONSTRAINT "PurchaseReversal_purchaseId_fkey" FOREIGN KEY ("purchaseId") REFERENCES "TyrePurchase"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
