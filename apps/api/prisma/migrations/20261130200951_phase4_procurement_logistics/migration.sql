-- CreateEnum
CREATE TYPE "ProcurementBatchStatus" AS ENUM ('DRAFT', 'PO_ISSUED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "PurchaseOrderStatus" AS ENUM ('DRAFT', 'CONFIRMED', 'RECEIVED', 'RECONCILED', 'CLOSED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "InventoryLocationType" AS ENUM ('DISTRIBUTOR', 'IN_TRANSIT', 'DEALER_HUB', 'QUARANTINE');

-- CreateEnum
CREATE TYPE "InventoryMovementType" AS ENUM ('GOODS_RECEIPT', 'QUARANTINE_RECEIPT', 'SHIPMENT_DISPATCH', 'DEALER_RECEIPT', 'HANDOVER_DELIVERY');

-- CreateEnum
CREATE TYPE "ShipmentStatus" AS ENUM ('DRAFT', 'READY_TO_DISPATCH', 'IN_TRANSIT', 'RECEIVED', 'EXCEPTION');

-- CreateEnum
CREATE TYPE "HandoverStatus" AS ENUM ('AWAITING_ACKNOWLEDGEMENT', 'DELIVERED', 'DISPUTED');

-- CreateEnum
CREATE TYPE "UtilizationReviewStatus" AS ENUM ('PENDING', 'COMPLETED');

-- AlterEnum
ALTER TYPE "BudgetLedgerEventType" ADD VALUE 'RECOGNIZE_EXPENDITURE';

-- AlterTable
ALTER TABLE "WorkshopEquipment" ADD COLUMN     "providedByUdaan" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "Supplier" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "categories" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "contactInfo" TEXT NOT NULL,
    "regionId" UUID,
    "leadTimeDays" INTEGER NOT NULL DEFAULT 7,
    "warrantyNotes" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "isDemoSeed" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "Supplier_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProcurementBatch" (
    "id" UUID NOT NULL,
    "batchCode" TEXT NOT NULL,
    "regionId" UUID NOT NULL,
    "budgetId" UUID NOT NULL,
    "status" "ProcurementBatchStatus" NOT NULL DEFAULT 'DRAFT',
    "totalQuantity" INTEGER NOT NULL,
    "totalAmountPaise" INTEGER NOT NULL,
    "createdById" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "ProcurementBatch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProcurementBatchItem" (
    "id" UUID NOT NULL,
    "batchId" UUID NOT NULL,
    "allocationId" UUID NOT NULL,
    "catalogItemId" UUID NOT NULL,
    "quantity" INTEGER NOT NULL,
    "unitPricePaise" INTEGER NOT NULL,
    "totalAmountPaise" INTEGER NOT NULL,

    CONSTRAINT "ProcurementBatchItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PurchaseOrder" (
    "id" UUID NOT NULL,
    "poNumber" TEXT NOT NULL,
    "batchId" UUID NOT NULL,
    "supplierId" UUID NOT NULL,
    "distributorId" UUID NOT NULL,
    "regionId" UUID NOT NULL,
    "budgetId" UUID NOT NULL,
    "status" "PurchaseOrderStatus" NOT NULL DEFAULT 'DRAFT',
    "totalAmountPaise" INTEGER NOT NULL,
    "expectedDeliveryDate" TIMESTAMPTZ(6) NOT NULL,
    "createdById" UUID NOT NULL,
    "confirmedById" UUID,
    "confirmedAt" TIMESTAMPTZ(6),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "PurchaseOrder_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PurchaseOrderItem" (
    "id" UUID NOT NULL,
    "purchaseOrderId" UUID NOT NULL,
    "catalogItemId" UUID NOT NULL,
    "quantity" INTEGER NOT NULL,
    "receivedQuantity" INTEGER NOT NULL DEFAULT 0,
    "acceptedQuantity" INTEGER NOT NULL DEFAULT 0,
    "rejectedQuantity" INTEGER NOT NULL DEFAULT 0,
    "unitPricePaise" INTEGER NOT NULL,
    "totalAmountPaise" INTEGER NOT NULL,

    CONSTRAINT "PurchaseOrderItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GoodsReceipt" (
    "id" UUID NOT NULL,
    "receiptNumber" TEXT NOT NULL,
    "purchaseOrderId" UUID NOT NULL,
    "distributorId" UUID NOT NULL,
    "receivedById" UUID NOT NULL,
    "notes" TEXT,
    "receivedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GoodsReceipt_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GoodsReceiptItem" (
    "id" UUID NOT NULL,
    "goodsReceiptId" UUID NOT NULL,
    "purchaseOrderItemId" UUID NOT NULL,
    "catalogItemId" UUID NOT NULL,
    "receivedQuantity" INTEGER NOT NULL,
    "acceptedQuantity" INTEGER NOT NULL,
    "rejectedQuantity" INTEGER NOT NULL DEFAULT 0,
    "defectNotes" TEXT,

    CONSTRAINT "GoodsReceiptItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SupplierInvoice" (
    "id" UUID NOT NULL,
    "invoiceNumber" TEXT NOT NULL,
    "purchaseOrderId" UUID NOT NULL,
    "supplierId" UUID NOT NULL,
    "amountPaise" INTEGER NOT NULL,
    "reconciledById" UUID NOT NULL,
    "reconciledAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "notes" TEXT,

    CONSTRAINT "SupplierInvoice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InventoryBalance" (
    "id" UUID NOT NULL,
    "locationType" "InventoryLocationType" NOT NULL,
    "locationId" UUID NOT NULL,
    "catalogItemId" UUID NOT NULL,
    "onHandQuantity" INTEGER NOT NULL DEFAULT 0,
    "reservedQuantity" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "InventoryBalance_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InventoryMovement" (
    "id" UUID NOT NULL,
    "locationType" "InventoryLocationType" NOT NULL,
    "locationId" UUID NOT NULL,
    "catalogItemId" UUID NOT NULL,
    "movementType" "InventoryMovementType" NOT NULL,
    "quantityDelta" INTEGER NOT NULL,
    "balanceAfter" INTEGER NOT NULL,
    "referenceType" TEXT NOT NULL,
    "referenceId" TEXT NOT NULL,
    "actorId" UUID NOT NULL,
    "notes" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InventoryMovement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Shipment" (
    "id" UUID NOT NULL,
    "shipmentNumber" TEXT NOT NULL,
    "distributorId" UUID NOT NULL,
    "dealerHubId" UUID NOT NULL,
    "regionId" UUID NOT NULL,
    "status" "ShipmentStatus" NOT NULL DEFAULT 'DRAFT',
    "trackingRef" TEXT,
    "createdById" UUID NOT NULL,
    "dispatchedAt" TIMESTAMPTZ(6),
    "receivedAt" TIMESTAMPTZ(6),
    "receivedById" UUID,
    "exceptionNotes" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "Shipment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ShipmentItem" (
    "id" UUID NOT NULL,
    "shipmentId" UUID NOT NULL,
    "allocationId" UUID NOT NULL,
    "catalogItemId" UUID NOT NULL,
    "quantity" INTEGER NOT NULL,

    CONSTRAINT "ShipmentItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EquipmentHandover" (
    "id" UUID NOT NULL,
    "allocationId" UUID NOT NULL,
    "workshopId" UUID NOT NULL,
    "dealerHubId" UUID NOT NULL,
    "catalogItemId" UUID NOT NULL,
    "quantity" INTEGER NOT NULL,
    "status" "HandoverStatus" NOT NULL DEFAULT 'AWAITING_ACKNOWLEDGEMENT',
    "initiatedById" UUID NOT NULL,
    "initiatedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "acknowledgedById" UUID,
    "acknowledgedAt" TIMESTAMPTZ(6),
    "isAssistedAck" BOOLEAN NOT NULL DEFAULT false,
    "evidenceNotes" TEXT,

    CONSTRAINT "EquipmentHandover_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UtilizationReview" (
    "id" UUID NOT NULL,
    "allocationId" UUID NOT NULL,
    "workshopId" UUID NOT NULL,
    "status" "UtilizationReviewStatus" NOT NULL DEFAULT 'PENDING',
    "dueDate" TIMESTAMPTZ(6) NOT NULL,
    "equipmentCondition" "EquipmentCondition",
    "isInUse" BOOLEAN,
    "usageFrequency" TEXT,
    "timeSavingsNotes" TEXT,
    "capabilityNotes" TEXT,
    "mechanicFeedback" TEXT,
    "assessorId" UUID,
    "source" "AssessmentSource",
    "completedAt" TIMESTAMPTZ(6),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UtilizationReview_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Supplier_code_key" ON "Supplier"("code");

-- CreateIndex
CREATE UNIQUE INDEX "ProcurementBatch_batchCode_key" ON "ProcurementBatch"("batchCode");

-- CreateIndex
CREATE INDEX "ProcurementBatch_regionId_status_idx" ON "ProcurementBatch"("regionId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "ProcurementBatchItem_allocationId_key" ON "ProcurementBatchItem"("allocationId");

-- CreateIndex
CREATE INDEX "ProcurementBatchItem_batchId_idx" ON "ProcurementBatchItem"("batchId");

-- CreateIndex
CREATE UNIQUE INDEX "PurchaseOrder_poNumber_key" ON "PurchaseOrder"("poNumber");

-- CreateIndex
CREATE INDEX "PurchaseOrder_regionId_status_idx" ON "PurchaseOrder"("regionId", "status");

-- CreateIndex
CREATE INDEX "PurchaseOrder_distributorId_status_idx" ON "PurchaseOrder"("distributorId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "PurchaseOrderItem_purchaseOrderId_catalogItemId_key" ON "PurchaseOrderItem"("purchaseOrderId", "catalogItemId");

-- CreateIndex
CREATE UNIQUE INDEX "GoodsReceipt_receiptNumber_key" ON "GoodsReceipt"("receiptNumber");

-- CreateIndex
CREATE UNIQUE INDEX "SupplierInvoice_purchaseOrderId_key" ON "SupplierInvoice"("purchaseOrderId");

-- CreateIndex
CREATE INDEX "InventoryBalance_locationType_locationId_idx" ON "InventoryBalance"("locationType", "locationId");

-- CreateIndex
CREATE UNIQUE INDEX "InventoryBalance_locationType_locationId_catalogItemId_key" ON "InventoryBalance"("locationType", "locationId", "catalogItemId");

-- CreateIndex
CREATE INDEX "InventoryMovement_locationType_locationId_createdAt_idx" ON "InventoryMovement"("locationType", "locationId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Shipment_shipmentNumber_key" ON "Shipment"("shipmentNumber");

-- CreateIndex
CREATE INDEX "Shipment_regionId_status_idx" ON "Shipment"("regionId", "status");

-- CreateIndex
CREATE INDEX "Shipment_dealerHubId_status_idx" ON "Shipment"("dealerHubId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "ShipmentItem_allocationId_key" ON "ShipmentItem"("allocationId");

-- CreateIndex
CREATE UNIQUE INDEX "EquipmentHandover_allocationId_key" ON "EquipmentHandover"("allocationId");

-- CreateIndex
CREATE INDEX "EquipmentHandover_workshopId_status_idx" ON "EquipmentHandover"("workshopId", "status");

-- CreateIndex
CREATE INDEX "EquipmentHandover_dealerHubId_status_idx" ON "EquipmentHandover"("dealerHubId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "UtilizationReview_allocationId_key" ON "UtilizationReview"("allocationId");

-- CreateIndex
CREATE INDEX "UtilizationReview_workshopId_status_idx" ON "UtilizationReview"("workshopId", "status");

-- AddForeignKey
ALTER TABLE "ProcurementBatchItem" ADD CONSTRAINT "ProcurementBatchItem_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "ProcurementBatch"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProcurementBatchItem" ADD CONSTRAINT "ProcurementBatchItem_allocationId_fkey" FOREIGN KEY ("allocationId") REFERENCES "BenefitAllocation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProcurementBatchItem" ADD CONSTRAINT "ProcurementBatchItem_catalogItemId_fkey" FOREIGN KEY ("catalogItemId") REFERENCES "BenefitCatalogItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PurchaseOrder" ADD CONSTRAINT "PurchaseOrder_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "ProcurementBatch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PurchaseOrder" ADD CONSTRAINT "PurchaseOrder_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PurchaseOrder" ADD CONSTRAINT "PurchaseOrder_distributorId_fkey" FOREIGN KEY ("distributorId") REFERENCES "Distributor"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PurchaseOrderItem" ADD CONSTRAINT "PurchaseOrderItem_purchaseOrderId_fkey" FOREIGN KEY ("purchaseOrderId") REFERENCES "PurchaseOrder"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PurchaseOrderItem" ADD CONSTRAINT "PurchaseOrderItem_catalogItemId_fkey" FOREIGN KEY ("catalogItemId") REFERENCES "BenefitCatalogItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GoodsReceipt" ADD CONSTRAINT "GoodsReceipt_purchaseOrderId_fkey" FOREIGN KEY ("purchaseOrderId") REFERENCES "PurchaseOrder"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GoodsReceiptItem" ADD CONSTRAINT "GoodsReceiptItem_goodsReceiptId_fkey" FOREIGN KEY ("goodsReceiptId") REFERENCES "GoodsReceipt"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupplierInvoice" ADD CONSTRAINT "SupplierInvoice_purchaseOrderId_fkey" FOREIGN KEY ("purchaseOrderId") REFERENCES "PurchaseOrder"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InventoryBalance" ADD CONSTRAINT "InventoryBalance_catalogItemId_fkey" FOREIGN KEY ("catalogItemId") REFERENCES "BenefitCatalogItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InventoryMovement" ADD CONSTRAINT "InventoryMovement_catalogItemId_fkey" FOREIGN KEY ("catalogItemId") REFERENCES "BenefitCatalogItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Shipment" ADD CONSTRAINT "Shipment_distributorId_fkey" FOREIGN KEY ("distributorId") REFERENCES "Distributor"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Shipment" ADD CONSTRAINT "Shipment_dealerHubId_fkey" FOREIGN KEY ("dealerHubId") REFERENCES "DealerHub"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShipmentItem" ADD CONSTRAINT "ShipmentItem_shipmentId_fkey" FOREIGN KEY ("shipmentId") REFERENCES "Shipment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShipmentItem" ADD CONSTRAINT "ShipmentItem_allocationId_fkey" FOREIGN KEY ("allocationId") REFERENCES "BenefitAllocation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShipmentItem" ADD CONSTRAINT "ShipmentItem_catalogItemId_fkey" FOREIGN KEY ("catalogItemId") REFERENCES "BenefitCatalogItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EquipmentHandover" ADD CONSTRAINT "EquipmentHandover_allocationId_fkey" FOREIGN KEY ("allocationId") REFERENCES "BenefitAllocation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EquipmentHandover" ADD CONSTRAINT "EquipmentHandover_workshopId_fkey" FOREIGN KEY ("workshopId") REFERENCES "Workshop"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EquipmentHandover" ADD CONSTRAINT "EquipmentHandover_catalogItemId_fkey" FOREIGN KEY ("catalogItemId") REFERENCES "BenefitCatalogItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UtilizationReview" ADD CONSTRAINT "UtilizationReview_allocationId_fkey" FOREIGN KEY ("allocationId") REFERENCES "BenefitAllocation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UtilizationReview" ADD CONSTRAINT "UtilizationReview_workshopId_fkey" FOREIGN KEY ("workshopId") REFERENCES "Workshop"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
