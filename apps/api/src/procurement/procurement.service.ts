import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  BenefitRequestStatus,
  BudgetLedgerEventType,
  BudgetReservationStatus,
  InventoryLocationType,
  InventoryMovementType,
  Prisma,
  ProcurementBatchStatus,
  PurchaseOrderStatus,
  ScopeType,
} from '@prisma/client';
import * as crypto from 'crypto';
import { AuthenticatedActor } from '../common/decorators/current-user.decorator';
import { ScopeService } from '../common/guards/scope.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateProcurementBatchDto,
  CreatePurchaseOrderDto,
  ReconcileInvoiceDto,
  ReceiveGoodsDto,
} from './dto/procurement.dto';

function hashPayload(payload: unknown): string {
  return crypto
    .createHash('sha256')
    .update(JSON.stringify(payload))
    .digest('hex');
}

@Injectable()
export class ProcurementService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly scopeService: ScopeService,
  ) {}

  async listSuppliers(actor: AuthenticatedActor) {
    const isNational = this.scopeService.hasNationalScope(actor);
    const regionIds = this.scopeService.getScopedIds(actor, ScopeType.REGION);

    const suppliers = await this.prisma.supplier.findMany({
      where: {
        isActive: true,
        ...(isNational
          ? {}
          : { OR: [{ regionId: null }, { regionId: { in: regionIds } }] }),
      },
      orderBy: { name: 'asc' },
    });
    return { data: suppliers };
  }

  async listDistributors(actor: AuthenticatedActor) {
    const isNational = this.scopeService.hasNationalScope(actor);
    const regionIds = this.scopeService.getScopedIds(actor, ScopeType.REGION);

    const distributors = await this.prisma.distributor.findMany({
      where: isNational ? {} : { regionId: { in: regionIds } },
      orderBy: { name: 'asc' },
    });
    return { data: distributors };
  }

  async getProcurementQueue(actor: AuthenticatedActor) {
    const isNational = this.scopeService.hasNationalScope(actor);
    const regionIds = this.scopeService.getScopedIds(actor, ScopeType.REGION);

    const allocations = await this.prisma.benefitAllocation.findMany({
      where: {
        status: 'AWAITING_PROCUREMENT',
        batchItem: null,
        reservation: { status: BudgetReservationStatus.RESERVED },
        ...(isNational ? {} : { workshop: { regionId: { in: regionIds } } }),
      },
      include: {
        workshop: {
          select: {
            id: true,
            name: true,
            influenceId: true,
            category: true,
            stockingType: true,
            regionId: true,
            dealerHub: { select: { id: true, name: true, city: true } },
            region: { select: { id: true, code: true, name: true } },
          },
        },
        catalogItem: {
          select: { id: true, sku: true, name: true, category: true },
        },
        reservation: {
          select: { id: true, budgetId: true, amountPaise: true, status: true },
        },
      },
      orderBy: { approvedAt: 'asc' },
    });

    return { data: allocations };
  }

  async createBatch(
    actor: AuthenticatedActor,
    dto: CreateProcurementBatchDto,
    idempotencyKey?: string,
  ) {
    if (!idempotencyKey?.trim()) {
      throw new BadRequestException(
        'Idempotency-Key header is required for batch creation',
      );
    }

    const uniqueIds = Array.from(new Set(dto.allocationIds)).sort();
    const operation = 'CREATE_PROCUREMENT_BATCH';
    const payloadHash = hashPayload({ allocationIds: uniqueIds });

    return this.prisma.$transaction(async (tx) => {
      const existingIdem = await tx.idempotencyRecord.findUnique({
        where: {
          actorId_operation_idempotencyKey: {
            actorId: actor.id,
            operation,
            idempotencyKey: idempotencyKey.trim(),
          },
        },
      });
      if (existingIdem) {
        if (existingIdem.payloadHash !== payloadHash) {
          throw new ConflictException(
            'Idempotency-Key reused with a different payload',
          );
        }
        return existingIdem.responseBody as Record<string, unknown>;
      }

      // Lock allocations in deterministic order
      await tx.$queryRaw`
        SELECT id FROM "BenefitAllocation"
        WHERE id = ANY(${uniqueIds}::uuid[])
        ORDER BY id ASC
        FOR UPDATE
      `;

      const allocations = await tx.benefitAllocation.findMany({
        where: { id: { in: uniqueIds } },
        include: {
          workshop: { select: { id: true, regionId: true } },
          reservation: true,
          batchItem: true,
        },
        orderBy: { id: 'asc' },
      });

      if (allocations.length !== uniqueIds.length) {
        throw new NotFoundException('One or more allocations not found');
      }

      const firstRegionId = allocations[0].workshop.regionId;
      this.scopeService.assertRegionAccess(actor, firstRegionId);

      const firstBudgetId = allocations[0].reservation?.budgetId;
      if (!firstBudgetId) {
        throw new ConflictException(
          'All allocations must have an active budget reservation',
        );
      }

      for (const al of allocations) {
        if (al.workshop.regionId !== firstRegionId) {
          throw new ConflictException(
            'Batch allocations must belong to the same region',
          );
        }
        if (
          al.status !== 'AWAITING_PROCUREMENT' ||
          al.reservation?.status !== BudgetReservationStatus.RESERVED
        ) {
          throw new ConflictException(
            `Allocation ${al.id} is not eligible for procurement (status: ${al.status})`,
          );
        }
        if (al.batchItem) {
          throw new ConflictException(
            `Allocation ${al.id} is already assigned to another procurement batch`,
          );
        }
        if (al.reservation.budgetId !== firstBudgetId) {
          throw new ConflictException(
            'MVP batches must share a single compatible regional budget',
          );
        }
      }

      const totalQuantity = allocations.reduce((s, a) => s + a.quantity, 0);
      const totalAmountPaise = allocations.reduce(
        (s, a) => s + a.approvedTotalPaise,
        0,
      );
      const batchCode = `BATCH-${Date.now().toString().slice(-6)}`;

      const batch = await tx.procurementBatch.create({
        data: {
          batchCode,
          regionId: firstRegionId,
          budgetId: firstBudgetId,
          status: ProcurementBatchStatus.DRAFT,
          totalQuantity,
          totalAmountPaise,
          createdById: actor.id,
          items: {
            create: allocations.map((al) => ({
              allocationId: al.id,
              catalogItemId: al.catalogItemId,
              quantity: al.quantity,
              unitPricePaise: al.unitPricePaise,
              totalAmountPaise: al.approvedTotalPaise,
            })),
          },
        },
        include: { items: true },
      });

      await tx.benefitAllocation.updateMany({
        where: { id: { in: uniqueIds } },
        data: { status: 'IN_PROCUREMENT_BATCH' },
      });

      await tx.auditLog.create({
        data: {
          actorId: actor.id,
          action: 'PROCUREMENT_BATCH_CREATED',
          entityType: 'ProcurementBatch',
          entityId: batch.id,
          metadata: {
            batchCode,
            allocationCount: allocations.length,
            totalAmountPaise,
          },
        },
      });

      const responseBody = { batch };
      await tx.idempotencyRecord.create({
        data: {
          actorId: actor.id,
          operation,
          idempotencyKey: idempotencyKey.trim(),
          payloadHash,
          statusCode: 201,
          responseBody: responseBody as unknown as Prisma.InputJsonValue,
        },
      });

      return responseBody;
    });
  }

  async listBatches(actor: AuthenticatedActor) {
    const isNational = this.scopeService.hasNationalScope(actor);
    const regionIds = this.scopeService.getScopedIds(actor, ScopeType.REGION);

    const batches = await this.prisma.procurementBatch.findMany({
      where: isNational ? {} : { regionId: { in: regionIds } },
      include: {
        items: {
          include: {
            catalogItem: { select: { sku: true, name: true } },
            allocation: {
              select: {
                id: true,
                workshop: { select: { name: true, influenceId: true } },
              },
            },
          },
        },
        purchaseOrders: {
          select: { id: true, poNumber: true, status: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
    return { data: batches };
  }

  async getBatchById(actor: AuthenticatedActor, id: string) {
    const batch = await this.prisma.procurementBatch.findUnique({
      where: { id },
      include: {
        items: {
          include: {
            catalogItem: true,
            allocation: {
              include: {
                workshop: {
                  select: { id: true, name: true, influenceId: true },
                },
              },
            },
          },
        },
        purchaseOrders: true,
      },
    });
    if (!batch) {
      throw new NotFoundException('Procurement batch not found');
    }
    this.scopeService.assertRegionAccess(actor, batch.regionId);
    return { batch };
  }

  async createPurchaseOrder(
    actor: AuthenticatedActor,
    dto: CreatePurchaseOrderDto,
  ) {
    const batch = await this.prisma.procurementBatch.findUnique({
      where: { id: dto.batchId },
      include: { items: true, purchaseOrders: true },
    });
    if (!batch) {
      throw new NotFoundException('Procurement batch not found');
    }
    this.scopeService.assertRegionAccess(actor, batch.regionId);

    if (
      batch.status !== ProcurementBatchStatus.DRAFT ||
      batch.purchaseOrders.length > 0
    ) {
      throw new ConflictException(
        'Purchase order already exists or batch is not in DRAFT status',
      );
    }

    const [supplier, distributor] = await Promise.all([
      this.prisma.supplier.findUnique({ where: { id: dto.supplierId } }),
      this.prisma.distributor.findUnique({ where: { id: dto.distributorId } }),
    ]);

    if (!supplier || !supplier.isActive) {
      throw new BadRequestException('Invalid or inactive supplier');
    }
    if (!distributor || distributor.regionId !== batch.regionId) {
      throw new BadRequestException(
        'Distributor must belong to the batch region',
      );
    }

    // Aggregate identical SKUs while preserving allocation traceability on the batch
    const skuGroups = new Map<
      string,
      { catalogItemId: string; quantity: number; unitPricePaise: number; totalAmountPaise: number }
    >();
    for (const item of batch.items) {
      const existing = skuGroups.get(item.catalogItemId);
      if (existing) {
        existing.quantity += item.quantity;
        existing.totalAmountPaise += item.totalAmountPaise;
      } else {
        skuGroups.set(item.catalogItemId, {
          catalogItemId: item.catalogItemId,
          quantity: item.quantity,
          unitPricePaise: item.unitPricePaise,
          totalAmountPaise: item.totalAmountPaise,
        });
      }
    }

    const leadDays = dto.leadTimeDays ?? supplier.leadTimeDays;
    const expectedDeliveryDate = new Date(
      Date.now() + leadDays * 24 * 60 * 60 * 1000,
    );
    const poNumber = `PO-DEMO-${Date.now().toString().slice(-6)}`;

    const po = await this.prisma.$transaction(async (tx) => {
      const created = await tx.purchaseOrder.create({
        data: {
          poNumber,
          batchId: batch.id,
          supplierId: supplier.id,
          distributorId: distributor.id,
          regionId: batch.regionId,
          budgetId: batch.budgetId,
          status: PurchaseOrderStatus.DRAFT,
          totalAmountPaise: batch.totalAmountPaise,
          expectedDeliveryDate,
          createdById: actor.id,
          items: {
            create: Array.from(skuGroups.values()),
          },
        },
        include: { items: { include: { catalogItem: true } }, supplier: true },
      });

      await tx.procurementBatch.update({
        where: { id: batch.id },
        data: { status: ProcurementBatchStatus.PO_ISSUED },
      });

      await tx.auditLog.create({
        data: {
          actorId: actor.id,
          action: 'PURCHASE_ORDER_CREATED',
          entityType: 'PurchaseOrder',
          entityId: created.id,
          metadata: { poNumber, totalAmountPaise: created.totalAmountPaise },
        },
      });

      return created;
    });

    return { purchaseOrder: po };
  }

  async confirmPurchaseOrder(
    actor: AuthenticatedActor,
    poId: string,
    idempotencyKey?: string,
  ) {
    if (!idempotencyKey?.trim()) {
      throw new BadRequestException(
        'Idempotency-Key header is required for PO confirmation',
      );
    }

    const poMeta = await this.prisma.purchaseOrder.findUnique({
      where: { id: poId },
      include: { batch: { include: { items: true } } },
    });
    if (!poMeta) {
      throw new NotFoundException('Purchase order not found');
    }
    this.scopeService.assertRegionAccess(actor, poMeta.regionId);

    const operation = 'CONFIRM_PURCHASE_ORDER';
    const payloadHash = hashPayload({ poId });

    return this.prisma.$transaction(async (tx) => {
      // Lock order: Budget -> PurchaseOrder
      const budgetRows = await tx.$queryRaw<
        Array<{
          id: string;
          allocatedPaise: number;
          reservedPaise: number;
          committedPaise: number;
          spentPaise: number;
        }>
      >`SELECT id, "allocatedPaise", "reservedPaise", "committedPaise", "spentPaise"
        FROM "Budget" WHERE id = ${poMeta.budgetId}::uuid FOR UPDATE`;
      const budget = budgetRows[0];

      const poRows = await tx.$queryRaw<
        Array<{ id: string; status: PurchaseOrderStatus; totalAmountPaise: number }>
      >`SELECT id, "status", "totalAmountPaise" FROM "PurchaseOrder" WHERE id = ${poId}::uuid FOR UPDATE`;
      const lockedPo = poRows[0];

      const existingIdem = await tx.idempotencyRecord.findUnique({
        where: {
          actorId_operation_idempotencyKey: {
            actorId: actor.id,
            operation,
            idempotencyKey: idempotencyKey.trim(),
          },
        },
      });
      if (existingIdem) {
        if (existingIdem.payloadHash !== payloadHash) {
          throw new ConflictException(
            'Idempotency-Key reused with a different payload',
          );
        }
        return existingIdem.responseBody as Record<string, unknown>;
      }

      if (lockedPo.status !== PurchaseOrderStatus.DRAFT) {
        throw new ConflictException(
          `Cannot confirm PO in status ${lockedPo.status}`,
        );
      }

      if (budget.reservedPaise < lockedPo.totalAmountPaise) {
        throw new ConflictException(
          'Insufficient reserved funds in budget to commit PO',
        );
      }

      const allocationIds = poMeta.batch.items.map((i) => i.allocationId);
      const reservations = await tx.budgetReservation.findMany({
        where: { allocationId: { in: allocationIds } },
      });

      for (const r of reservations) {
        if (r.status !== BudgetReservationStatus.RESERVED) {
          throw new ConflictException(
            `Reservation ${r.id} is not in RESERVED state`,
          );
        }
      }

      // Transfer RESERVED -> COMMITTED (Available balance remains unchanged)
      await tx.budget.update({
        where: { id: budget.id },
        data: {
          reservedPaise: { decrement: lockedPo.totalAmountPaise },
          committedPaise: { increment: lockedPo.totalAmountPaise },
        },
      });

      await tx.budgetReservation.updateMany({
        where: { allocationId: { in: allocationIds } },
        data: { status: BudgetReservationStatus.COMMITTED },
      });

      const availableBalance =
        budget.allocatedPaise -
        (budget.reservedPaise - lockedPo.totalAmountPaise) -
        (budget.committedPaise + lockedPo.totalAmountPaise) -
        budget.spentPaise;

      await tx.budgetLedger.create({
        data: {
          budgetId: budget.id,
          eventType: BudgetLedgerEventType.COMMIT,
          amountPaise: lockedPo.totalAmountPaise,
          balanceAfterPaise: availableBalance,
          referenceType: 'PURCHASE_ORDER',
          referenceId: poId,
          actorId: actor.id,
          notes: `Committed PO ${poMeta.poNumber} (RESERVED -> COMMITTED)`,
        },
      });

      const confirmedPo = await tx.purchaseOrder.update({
        where: { id: poId },
        data: {
          status: PurchaseOrderStatus.CONFIRMED,
          confirmedById: actor.id,
          confirmedAt: new Date(),
        },
      });

      // Update linked BenefitRequests to ORDERED
      const allocations = await tx.benefitAllocation.findMany({
        where: { id: { in: allocationIds } },
        select: { benefitRequestId: true },
      });
      await tx.benefitRequest.updateMany({
        where: { id: { in: allocations.map((a) => a.benefitRequestId) } },
        data: { status: BenefitRequestStatus.ORDERED },
      });

      await tx.auditLog.create({
        data: {
          actorId: actor.id,
          action: 'PURCHASE_ORDER_CONFIRMED',
          entityType: 'PurchaseOrder',
          entityId: poId,
          metadata: {
            poNumber: poMeta.poNumber,
            committedPaise: lockedPo.totalAmountPaise,
          },
        },
      });

      await tx.outboxEvent.create({
        data: {
          eventType: 'PurchaseOrderConfirmed',
          aggregateId: poId,
          payload: { poId, poNumber: poMeta.poNumber },
        },
      });

      const responseBody = {
        purchaseOrder: confirmedPo,
        budgetAvailablePaise: availableBalance,
      };
      await tx.idempotencyRecord.create({
        data: {
          actorId: actor.id,
          operation,
          idempotencyKey: idempotencyKey.trim(),
          payloadHash,
          statusCode: 201,
          responseBody: responseBody as unknown as Prisma.InputJsonValue,
        },
      });

      return responseBody;
    });
  }

  async listPurchaseOrders(actor: AuthenticatedActor) {
    const isNational = this.scopeService.hasNationalScope(actor);
    const regionIds = this.scopeService.getScopedIds(actor, ScopeType.REGION);

    const pos = await this.prisma.purchaseOrder.findMany({
      where: isNational ? {} : { regionId: { in: regionIds } },
      include: {
        supplier: { select: { name: true, code: true } },
        distributor: { select: { name: true, code: true } },
        batch: {
          select: {
            batchCode: true,
            items: {
              select: {
                allocationId: true,
                catalogItemId: true,
                quantity: true,
              },
            },
          },
        },
        items: { include: { catalogItem: { select: { sku: true, name: true } } } },
        invoice: true,
      },
      orderBy: { createdAt: 'desc' },
    });
    return { data: pos };
  }

  async getPurchaseOrderById(actor: AuthenticatedActor, id: string) {
    const po = await this.prisma.purchaseOrder.findUnique({
      where: { id },
      include: {
        supplier: true,
        distributor: true,
        batch: {
          include: {
            items: {
              include: {
                allocation: {
                  include: {
                    workshop: { select: { id: true, name: true, influenceId: true } },
                  },
                },
              },
            },
          },
        },
        items: { include: { catalogItem: true } },
        goodsReceipts: { include: { items: true } },
        invoice: true,
      },
    });
    if (!po) {
      throw new NotFoundException('Purchase order not found');
    }
    this.scopeService.assertRegionAccess(actor, po.regionId);
    return { purchaseOrder: po };
  }

  async receiveGoods(
    actor: AuthenticatedActor,
    poId: string,
    dto: ReceiveGoodsDto,
    idempotencyKey?: string,
  ) {
    if (!idempotencyKey?.trim()) {
      throw new BadRequestException(
        'Idempotency-Key header is required for goods receipt',
      );
    }

    const poMeta = await this.prisma.purchaseOrder.findUnique({
      where: { id: poId },
      include: { items: true },
    });
    if (!poMeta) {
      throw new NotFoundException('Purchase order not found');
    }
    this.scopeService.assertRegionAccess(actor, poMeta.regionId);

    const operation = 'RECEIVE_GOODS';
    const payloadHash = hashPayload({ poId, lines: dto.lines });

    return this.prisma.$transaction(async (tx) => {
      const poRows = await tx.$queryRaw<
        Array<{ id: string; status: PurchaseOrderStatus }>
      >`SELECT id, "status" FROM "PurchaseOrder" WHERE id = ${poId}::uuid FOR UPDATE`;
      const lockedPo = poRows[0];

      const existingIdem = await tx.idempotencyRecord.findUnique({
        where: {
          actorId_operation_idempotencyKey: {
            actorId: actor.id,
            operation,
            idempotencyKey: idempotencyKey.trim(),
          },
        },
      });
      if (existingIdem) {
        if (existingIdem.payloadHash !== payloadHash) {
          throw new ConflictException(
            'Idempotency-Key reused with a different payload',
          );
        }
        return existingIdem.responseBody as Record<string, unknown>;
      }

      if (lockedPo.status !== PurchaseOrderStatus.CONFIRMED) {
        throw new ConflictException(
          `Goods receipt requires PO in CONFIRMED state (current: ${lockedPo.status})`,
        );
      }

      const poItems = await tx.purchaseOrderItem.findMany({
        where: { purchaseOrderId: poId },
      });
      const itemMap = new Map(poItems.map((i) => [i.id, i]));

      const receipt = await tx.goodsReceipt.create({
        data: {
          receiptNumber: `GRN-DEMO-${Date.now().toString().slice(-6)}`,
          purchaseOrderId: poId,
          distributorId: poMeta.distributorId,
          receivedById: actor.id,
          notes: dto.notes?.trim() || null,
        },
      });

      for (const line of dto.lines) {
        const poItem = itemMap.get(line.purchaseOrderItemId);
        if (!poItem) {
          throw new BadRequestException(
            `Invalid purchaseOrderItemId ${line.purchaseOrderItemId}`,
          );
        }
        if (line.acceptedQuantity + line.rejectedQuantity !== line.receivedQuantity) {
          throw new BadRequestException(
            'acceptedQuantity + rejectedQuantity must equal receivedQuantity',
          );
        }
        const remaining = poItem.quantity - poItem.receivedQuantity;
        if (line.receivedQuantity > remaining) {
          throw new ConflictException(
            `Received quantity (${line.receivedQuantity}) exceeds outstanding quantity (${remaining})`,
          );
        }

        await tx.goodsReceiptItem.create({
          data: {
            goodsReceiptId: receipt.id,
            purchaseOrderItemId: poItem.id,
            catalogItemId: poItem.catalogItemId,
            receivedQuantity: line.receivedQuantity,
            acceptedQuantity: line.acceptedQuantity,
            rejectedQuantity: line.rejectedQuantity,
            defectNotes: line.defectNotes?.trim() || null,
          },
        });

        await tx.purchaseOrderItem.update({
          where: { id: poItem.id },
          data: {
            receivedQuantity: { increment: line.receivedQuantity },
            acceptedQuantity: { increment: line.acceptedQuantity },
            rejectedQuantity: { increment: line.rejectedQuantity },
          },
        });

        if (line.acceptedQuantity > 0) {
          const bal = await tx.inventoryBalance.upsert({
            where: {
              locationType_locationId_catalogItemId: {
                locationType: InventoryLocationType.DISTRIBUTOR,
                locationId: poMeta.distributorId,
                catalogItemId: poItem.catalogItemId,
              },
            },
            update: { onHandQuantity: { increment: line.acceptedQuantity } },
            create: {
              locationType: InventoryLocationType.DISTRIBUTOR,
              locationId: poMeta.distributorId,
              catalogItemId: poItem.catalogItemId,
              onHandQuantity: line.acceptedQuantity,
            },
          });

          await tx.inventoryMovement.create({
            data: {
              locationType: InventoryLocationType.DISTRIBUTOR,
              locationId: poMeta.distributorId,
              catalogItemId: poItem.catalogItemId,
              movementType: InventoryMovementType.GOODS_RECEIPT,
              quantityDelta: line.acceptedQuantity,
              balanceAfter: bal.onHandQuantity,
              referenceType: 'GOODS_RECEIPT',
              referenceId: receipt.id,
              actorId: actor.id,
              notes: `Accepted from PO ${poMeta.poNumber}`,
            },
          });
        }

        if (line.rejectedQuantity > 0) {
          const qBal = await tx.inventoryBalance.upsert({
            where: {
              locationType_locationId_catalogItemId: {
                locationType: InventoryLocationType.QUARANTINE,
                locationId: poMeta.distributorId,
                catalogItemId: poItem.catalogItemId,
              },
            },
            update: { onHandQuantity: { increment: line.rejectedQuantity } },
            create: {
              locationType: InventoryLocationType.QUARANTINE,
              locationId: poMeta.distributorId,
              catalogItemId: poItem.catalogItemId,
              onHandQuantity: line.rejectedQuantity,
            },
          });

          await tx.inventoryMovement.create({
            data: {
              locationType: InventoryLocationType.QUARANTINE,
              locationId: poMeta.distributorId,
              catalogItemId: poItem.catalogItemId,
              movementType: InventoryMovementType.QUARANTINE_RECEIPT,
              quantityDelta: line.rejectedQuantity,
              balanceAfter: qBal.onHandQuantity,
              referenceType: 'GOODS_RECEIPT_DEFECT',
              referenceId: receipt.id,
              actorId: actor.id,
              notes: line.defectNotes?.trim() || 'Damaged/defective on receipt',
            },
          });
        }
      }

      const updatedPo = await tx.purchaseOrder.update({
        where: { id: poId },
        data: { status: PurchaseOrderStatus.RECEIVED },
      });

      await tx.auditLog.create({
        data: {
          actorId: actor.id,
          action: 'GOODS_RECEIVED',
          entityType: 'PurchaseOrder',
          entityId: poId,
          metadata: { receiptId: receipt.id, receiptNumber: receipt.receiptNumber },
        },
      });

      const responseBody = { receipt, purchaseOrder: updatedPo };
      await tx.idempotencyRecord.create({
        data: {
          actorId: actor.id,
          operation,
          idempotencyKey: idempotencyKey.trim(),
          payloadHash,
          statusCode: 201,
          responseBody: responseBody as unknown as Prisma.InputJsonValue,
        },
      });

      return responseBody;
    });
  }

  async reconcileInvoice(
    actor: AuthenticatedActor,
    poId: string,
    dto: ReconcileInvoiceDto,
    idempotencyKey?: string,
  ) {
    if (!idempotencyKey?.trim()) {
      throw new BadRequestException(
        'Idempotency-Key header is required for invoice reconciliation',
      );
    }

    const poMeta = await this.prisma.purchaseOrder.findUnique({
      where: { id: poId },
      include: { items: true, batch: { include: { items: true } } },
    });
    if (!poMeta) {
      throw new NotFoundException('Purchase order not found');
    }
    this.scopeService.assertRegionAccess(actor, poMeta.regionId);

    const operation = 'RECONCILE_INVOICE';
    const payloadHash = hashPayload({
      poId,
      invoiceNumber: dto.invoiceNumber.trim(),
      amountPaise: dto.amountPaise,
    });

    return this.prisma.$transaction(async (tx) => {
      const budgetRows = await tx.$queryRaw<
        Array<{
          id: string;
          allocatedPaise: number;
          reservedPaise: number;
          committedPaise: number;
          spentPaise: number;
        }>
      >`SELECT id, "allocatedPaise", "reservedPaise", "committedPaise", "spentPaise"
        FROM "Budget" WHERE id = ${poMeta.budgetId}::uuid FOR UPDATE`;
      const budget = budgetRows[0];

      const poRows = await tx.$queryRaw<
        Array<{ id: string; status: PurchaseOrderStatus; totalAmountPaise: number }>
      >`SELECT id, "status", "totalAmountPaise" FROM "PurchaseOrder" WHERE id = ${poId}::uuid FOR UPDATE`;
      const lockedPo = poRows[0];

      const existingIdem = await tx.idempotencyRecord.findUnique({
        where: {
          actorId_operation_idempotencyKey: {
            actorId: actor.id,
            operation,
            idempotencyKey: idempotencyKey.trim(),
          },
        },
      });
      if (existingIdem) {
        if (existingIdem.payloadHash !== payloadHash) {
          throw new ConflictException(
            'Idempotency-Key reused with a different payload',
          );
        }
        return existingIdem.responseBody as Record<string, unknown>;
      }

      if (lockedPo.status !== PurchaseOrderStatus.RECEIVED) {
        throw new ConflictException(
          `Invoice reconciliation requires PO in RECEIVED state (current: ${lockedPo.status})`,
        );
      }

      if (dto.amountPaise > lockedPo.totalAmountPaise) {
        throw new ConflictException(
          `Invoice amount (${dto.amountPaise}) exceeds committed PO amount (${lockedPo.totalAmountPaise}); requires additional funding approval`,
        );
      }
      if (dto.amountPaise !== lockedPo.totalAmountPaise) {
        throw new ConflictException(
          'MVP invoice reconciliation requires exact match to accepted PO amount',
        );
      }
      if (budget.committedPaise < dto.amountPaise) {
        throw new ConflictException(
          'Insufficient committed funds to recognize expenditure',
        );
      }

      const invoice = await tx.supplierInvoice.create({
        data: {
          invoiceNumber: dto.invoiceNumber.trim(),
          purchaseOrderId: poId,
          supplierId: poMeta.supplierId,
          amountPaise: dto.amountPaise,
          reconciledById: actor.id,
          notes: dto.notes?.trim() || null,
        },
      });

      // COMMITTED -> SPENT
      await tx.budget.update({
        where: { id: budget.id },
        data: {
          committedPaise: { decrement: dto.amountPaise },
          spentPaise: { increment: dto.amountPaise },
        },
      });

      const allocationIds = poMeta.batch.items.map((i) => i.allocationId);
      await tx.budgetReservation.updateMany({
        where: { allocationId: { in: allocationIds } },
        data: { status: BudgetReservationStatus.SPENT },
      });

      const availableBalance =
        budget.allocatedPaise -
        budget.reservedPaise -
        (budget.committedPaise - dto.amountPaise) -
        (budget.spentPaise + dto.amountPaise);

      await tx.budgetLedger.create({
        data: {
          budgetId: budget.id,
          eventType: BudgetLedgerEventType.RECOGNIZE_EXPENDITURE,
          amountPaise: dto.amountPaise,
          balanceAfterPaise: availableBalance,
          referenceType: 'SUPPLIER_INVOICE',
          referenceId: invoice.id,
          actorId: actor.id,
          notes: `Reconciled invoice ${invoice.invoiceNumber} (COMMITTED -> SPENT)`,
        },
      });

      const reconciledPo = await tx.purchaseOrder.update({
        where: { id: poId },
        data: { status: PurchaseOrderStatus.RECONCILED },
      });

      await tx.auditLog.create({
        data: {
          actorId: actor.id,
          action: 'SUPPLIER_INVOICE_RECONCILED',
          entityType: 'PurchaseOrder',
          entityId: poId,
          metadata: {
            invoiceId: invoice.id,
            invoiceNumber: invoice.invoiceNumber,
            amountPaise: dto.amountPaise,
          },
        },
      });

      const responseBody = {
        invoice,
        purchaseOrder: reconciledPo,
        budgetAvailablePaise: availableBalance,
      };
      await tx.idempotencyRecord.create({
        data: {
          actorId: actor.id,
          operation,
          idempotencyKey: idempotencyKey.trim(),
          payloadHash,
          statusCode: 201,
          responseBody: responseBody as unknown as Prisma.InputJsonValue,
        },
      });

      return responseBody;
    });
  }
}
