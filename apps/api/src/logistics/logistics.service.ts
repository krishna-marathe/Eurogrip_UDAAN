import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  AssessmentSource,
  BenefitRequestStatus,
  EquipmentCondition,
  HandoverStatus,
  InventoryLocationType,
  InventoryMovementType,
  Prisma,
  Role,
  ScopeType,
  ShipmentStatus,
  UtilizationReviewStatus,
} from '@prisma/client';
import * as crypto from 'crypto';
import { AuthenticatedActor } from '../common/decorators/current-user.decorator';
import { ScopeService } from '../common/guards/scope.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  AcknowledgeHandoverDto,
  CompleteUtilizationReviewDto,
  CreateShipmentDto,
  InitiateHandoverDto,
} from './dto/logistics.dto';

function hashPayload(payload: unknown): string {
  return crypto
    .createHash('sha256')
    .update(JSON.stringify(payload))
    .digest('hex');
}

const DEFAULT_UTILIZATION_DAYS = Number(
  process.env.UTILIZATION_REVIEW_DAYS || 30,
);

@Injectable()
export class LogisticsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly scopeService: ScopeService,
  ) {}

  async getInventory(actor: AuthenticatedActor) {
    const isNational = this.scopeService.hasNationalScope(actor);
    const regionIds = this.scopeService.getScopedIds(actor, ScopeType.REGION);
    const dealerHubIds = this.scopeService.getScopedIds(
      actor,
      ScopeType.DEALER_HUB,
    );

    let allowedLocations: string[] | null = null;
    if (!isNational) {
      const [dists, hubs] = await Promise.all([
        this.prisma.distributor.findMany({
          where: { regionId: { in: regionIds } },
          select: { id: true },
        }),
        this.prisma.dealerHub.findMany({
          where:
            dealerHubIds.length > 0
              ? { id: { in: dealerHubIds } }
              : { regionId: { in: regionIds } },
          select: { id: true },
        }),
      ]);
      allowedLocations = [
        ...dists.map((d) => d.id),
        ...hubs.map((h) => h.id),
      ];
    }

    const balances = await this.prisma.inventoryBalance.findMany({
      where: allowedLocations
        ? { locationId: { in: allowedLocations } }
        : undefined,
      include: {
        catalogItem: { select: { id: true, sku: true, name: true, category: true } },
      },
      orderBy: [{ locationType: 'asc' }, { updatedAt: 'desc' }],
    });

    return { data: balances };
  }

  async getInventoryMovements(actor: AuthenticatedActor) {
    const isNational = this.scopeService.hasNationalScope(actor);
    const regionIds = this.scopeService.getScopedIds(actor, ScopeType.REGION);
    const dealerHubIds = this.scopeService.getScopedIds(
      actor,
      ScopeType.DEALER_HUB,
    );

    let allowedLocations: string[] | null = null;
    if (!isNational) {
      const [dists, hubs] = await Promise.all([
        this.prisma.distributor.findMany({
          where: { regionId: { in: regionIds } },
          select: { id: true },
        }),
        this.prisma.dealerHub.findMany({
          where:
            dealerHubIds.length > 0
              ? { id: { in: dealerHubIds } }
              : { regionId: { in: regionIds } },
          select: { id: true },
        }),
      ]);
      allowedLocations = [
        ...dists.map((d) => d.id),
        ...hubs.map((h) => h.id),
      ];
    }

    const movements = await this.prisma.inventoryMovement.findMany({
      where: allowedLocations
        ? { locationId: { in: allowedLocations } }
        : undefined,
      include: {
        catalogItem: { select: { sku: true, name: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    return { data: movements };
  }

  async createShipment(actor: AuthenticatedActor, dto: CreateShipmentDto) {
    const [distributor, dealerHub] = await Promise.all([
      this.prisma.distributor.findUnique({ where: { id: dto.distributorId } }),
      this.prisma.dealerHub.findUnique({ where: { id: dto.dealerHubId } }),
    ]);

    if (!distributor || !dealerHub) {
      throw new BadRequestException('Invalid distributorId or dealerHubId');
    }
    if (distributor.regionId !== dealerHub.regionId) {
      throw new ConflictException(
        'Distributor and DealerHub must belong to the same region',
      );
    }
    this.scopeService.assertRegionAccess(actor, distributor.regionId);

    const uniqueIds = Array.from(new Set(dto.allocationIds)).sort();
    const allocations = await this.prisma.benefitAllocation.findMany({
      where: { id: { in: uniqueIds } },
      include: {
        workshop: { select: { id: true, dealerHubId: true, regionId: true } },
        shipmentItem: true,
        batchItem: {
          include: {
            batch: { include: { purchaseOrders: true } },
          },
        },
      },
    });

    if (allocations.length !== uniqueIds.length) {
      throw new NotFoundException('One or more allocations not found');
    }

    for (const al of allocations) {
      if (al.workshop.dealerHubId !== dealerHub.id) {
        throw new ConflictException(
          `Allocation ${al.id} belongs to a different dealer hub`,
        );
      }
      if (al.shipmentItem) {
        throw new ConflictException(
          `Allocation ${al.id} is already assigned to a shipment`,
        );
      }
      const po = al.batchItem?.batch.purchaseOrders[0];
      if (!po || (po.status !== 'RECEIVED' && po.status !== 'RECONCILED')) {
        throw new ConflictException(
          `Allocation ${al.id} has not been received into distributor inventory yet`,
        );
      }
    }

    const shipmentNumber = `SHP-DEMO-${Date.now().toString().slice(-6)}`;

    const shipment = await this.prisma.$transaction(async (tx) => {
      const created = await tx.shipment.create({
        data: {
          shipmentNumber,
          distributorId: distributor.id,
          dealerHubId: dealerHub.id,
          regionId: distributor.regionId,
          status: ShipmentStatus.READY_TO_DISPATCH,
          trackingRef: dto.trackingRef?.trim() || null,
          createdById: actor.id,
          items: {
            create: allocations.map((al) => ({
              allocationId: al.id,
              catalogItemId: al.catalogItemId,
              quantity: al.quantity,
            })),
          },
        },
        include: {
          items: { include: { catalogItem: true } },
          dealerHub: true,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: actor.id,
          action: 'SHIPMENT_CREATED',
          entityType: 'Shipment',
          entityId: created.id,
          metadata: { shipmentNumber, dealerHubId: dealerHub.id },
        },
      });

      return created;
    });

    return { shipment };
  }

  async listShipments(actor: AuthenticatedActor) {
    const isNational = this.scopeService.hasNationalScope(actor);
    const regionIds = this.scopeService.getScopedIds(actor, ScopeType.REGION);
    const dealerHubIds = this.scopeService.getScopedIds(
      actor,
      ScopeType.DEALER_HUB,
    );

    const where: Prisma.ShipmentWhereInput = isNational
      ? {}
      : dealerHubIds.length > 0
        ? { dealerHubId: { in: dealerHubIds } }
        : { regionId: { in: regionIds } };

    const shipments = await this.prisma.shipment.findMany({
      where,
      include: {
        distributor: { select: { id: true, name: true, code: true } },
        dealerHub: { select: { id: true, name: true, city: true } },
        items: {
          include: {
            catalogItem: { select: { id: true, sku: true, name: true } },
            allocation: {
              select: {
                id: true,
                workshopId: true,
                status: true,
                workshop: { select: { name: true, influenceId: true } },
              },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return { data: shipments };
  }

  async getShipmentById(actor: AuthenticatedActor, id: string) {
    const shipment = await this.prisma.shipment.findUnique({
      where: { id },
      include: {
        distributor: true,
        dealerHub: true,
        items: {
          include: {
            catalogItem: true,
            allocation: { include: { workshop: true } },
          },
        },
      },
    });
    if (!shipment) {
      throw new NotFoundException('Shipment not found');
    }

    const dealerHubIds = this.scopeService.getScopedIds(
      actor,
      ScopeType.DEALER_HUB,
    );
    if (
      !this.scopeService.hasNationalScope(actor) &&
      !dealerHubIds.includes(shipment.dealerHubId)
    ) {
      this.scopeService.assertRegionAccess(actor, shipment.regionId);
    }

    return { shipment };
  }

  async dispatchShipment(
    actor: AuthenticatedActor,
    id: string,
    idempotencyKey?: string,
  ) {
    if (!idempotencyKey?.trim()) {
      throw new BadRequestException(
        'Idempotency-Key header is required for shipment dispatch',
      );
    }

    const shpMeta = await this.prisma.shipment.findUnique({
      where: { id },
      include: { items: true },
    });
    if (!shpMeta) {
      throw new NotFoundException('Shipment not found');
    }
    this.scopeService.assertRegionAccess(actor, shpMeta.regionId);

    const operation = 'DISPATCH_SHIPMENT';
    const payloadHash = hashPayload({ id });

    return this.prisma.$transaction(async (tx) => {
      const shpRows = await tx.$queryRaw<
        Array<{ id: string; status: ShipmentStatus }>
      >`SELECT id, "status" FROM "Shipment" WHERE id = ${id}::uuid FOR UPDATE`;
      const lockedShp = shpRows[0];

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

      if (
        lockedShp.status !== ShipmentStatus.DRAFT &&
        lockedShp.status !== ShipmentStatus.READY_TO_DISPATCH
      ) {
        throw new ConflictException(
          `Cannot dispatch shipment in status ${lockedShp.status}`,
        );
      }

      for (const item of shpMeta.items) {
        const balRows = await tx.$queryRaw<
          Array<{ id: string; onHandQuantity: number }>
        >`SELECT id, "onHandQuantity" FROM "InventoryBalance"
          WHERE "locationType" = 'DISTRIBUTOR'::"InventoryLocationType"
            AND "locationId" = ${shpMeta.distributorId}::uuid
            AND "catalogItemId" = ${item.catalogItemId}::uuid
          FOR UPDATE`;

        const bal = balRows[0];
        if (!bal || bal.onHandQuantity < item.quantity) {
          throw new ConflictException(
            `Insufficient distributor stock for item ${item.catalogItemId}`,
          );
        }

        const updatedDist = await tx.inventoryBalance.update({
          where: { id: bal.id },
          data: { onHandQuantity: { decrement: item.quantity } },
        });

        await tx.inventoryMovement.create({
          data: {
            locationType: InventoryLocationType.DISTRIBUTOR,
            locationId: shpMeta.distributorId,
            catalogItemId: item.catalogItemId,
            movementType: InventoryMovementType.SHIPMENT_DISPATCH,
            quantityDelta: -item.quantity,
            balanceAfter: updatedDist.onHandQuantity,
            referenceType: 'SHIPMENT',
            referenceId: id,
            actorId: actor.id,
            notes: `Dispatched shipment ${shpMeta.shipmentNumber}`,
          },
        });

        const transitBal = await tx.inventoryBalance.upsert({
          where: {
            locationType_locationId_catalogItemId: {
              locationType: InventoryLocationType.IN_TRANSIT,
              locationId: id,
              catalogItemId: item.catalogItemId,
            },
          },
          update: { onHandQuantity: { increment: item.quantity } },
          create: {
            locationType: InventoryLocationType.IN_TRANSIT,
            locationId: id,
            catalogItemId: item.catalogItemId,
            onHandQuantity: item.quantity,
          },
        });

        await tx.inventoryMovement.create({
          data: {
            locationType: InventoryLocationType.IN_TRANSIT,
            locationId: id,
            catalogItemId: item.catalogItemId,
            movementType: InventoryMovementType.SHIPMENT_DISPATCH,
            quantityDelta: item.quantity,
            balanceAfter: transitBal.onHandQuantity,
            referenceType: 'SHIPMENT',
            referenceId: id,
            actorId: actor.id,
            notes: `In-transit for shipment ${shpMeta.shipmentNumber}`,
          },
        });
      }

      const dispatched = await tx.shipment.update({
        where: { id },
        data: { status: ShipmentStatus.IN_TRANSIT, dispatchedAt: new Date() },
      });

      const allocations = await tx.benefitAllocation.findMany({
        where: { id: { in: shpMeta.items.map((i) => i.allocationId) } },
        select: { benefitRequestId: true },
      });
      await tx.benefitRequest.updateMany({
        where: { id: { in: allocations.map((a) => a.benefitRequestId) } },
        data: { status: BenefitRequestStatus.IN_TRANSIT },
      });

      await tx.auditLog.create({
        data: {
          actorId: actor.id,
          action: 'SHIPMENT_DISPATCHED',
          entityType: 'Shipment',
          entityId: id,
          metadata: { shipmentNumber: shpMeta.shipmentNumber },
        },
      });

      const responseBody = { shipment: dispatched };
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

  async receiveShipment(
    actor: AuthenticatedActor,
    id: string,
    idempotencyKey?: string,
  ) {
    if (!idempotencyKey?.trim()) {
      throw new BadRequestException(
        'Idempotency-Key header is required for shipment receipt',
      );
    }

    const shpMeta = await this.prisma.shipment.findUnique({
      where: { id },
      include: { items: true },
    });
    if (!shpMeta) {
      throw new NotFoundException('Shipment not found');
    }

    const dealerHubIds = this.scopeService.getScopedIds(
      actor,
      ScopeType.DEALER_HUB,
    );
    const isDealer = actor.roleAssignments.some(
      (ra) => ra.role === Role.DEALER,
    );
    if (isDealer && !dealerHubIds.includes(shpMeta.dealerHubId)) {
      throw new ForbiddenException(
        'Access denied: shipment is destined for another dealer hub',
      );
    }
    if (!isDealer) {
      this.scopeService.assertRegionAccess(actor, shpMeta.regionId);
    }

    const operation = 'RECEIVE_SHIPMENT';
    const payloadHash = hashPayload({ id });

    return this.prisma.$transaction(async (tx) => {
      const shpRows = await tx.$queryRaw<
        Array<{ id: string; status: ShipmentStatus }>
      >`SELECT id, "status" FROM "Shipment" WHERE id = ${id}::uuid FOR UPDATE`;
      const lockedShp = shpRows[0];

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

      if (lockedShp.status !== ShipmentStatus.IN_TRANSIT) {
        throw new ConflictException(
          `Shipment receipt requires IN_TRANSIT status (current: ${lockedShp.status})`,
        );
      }

      for (const item of shpMeta.items) {
        const transitBal = await tx.inventoryBalance.update({
          where: {
            locationType_locationId_catalogItemId: {
              locationType: InventoryLocationType.IN_TRANSIT,
              locationId: id,
              catalogItemId: item.catalogItemId,
            },
          },
          data: { onHandQuantity: { decrement: item.quantity } },
        });

        await tx.inventoryMovement.create({
          data: {
            locationType: InventoryLocationType.IN_TRANSIT,
            locationId: id,
            catalogItemId: item.catalogItemId,
            movementType: InventoryMovementType.DEALER_RECEIPT,
            quantityDelta: -item.quantity,
            balanceAfter: transitBal.onHandQuantity,
            referenceType: 'SHIPMENT_RECEIPT',
            referenceId: id,
            actorId: actor.id,
          },
        });

        const hubBal = await tx.inventoryBalance.upsert({
          where: {
            locationType_locationId_catalogItemId: {
              locationType: InventoryLocationType.DEALER_HUB,
              locationId: shpMeta.dealerHubId,
              catalogItemId: item.catalogItemId,
            },
          },
          update: { onHandQuantity: { increment: item.quantity } },
          create: {
            locationType: InventoryLocationType.DEALER_HUB,
            locationId: shpMeta.dealerHubId,
            catalogItemId: item.catalogItemId,
            onHandQuantity: item.quantity,
          },
        });

        await tx.inventoryMovement.create({
          data: {
            locationType: InventoryLocationType.DEALER_HUB,
            locationId: shpMeta.dealerHubId,
            catalogItemId: item.catalogItemId,
            movementType: InventoryMovementType.DEALER_RECEIPT,
            quantityDelta: item.quantity,
            balanceAfter: hubBal.onHandQuantity,
            referenceType: 'SHIPMENT_RECEIPT',
            referenceId: id,
            actorId: actor.id,
            notes: `Received at DealerHub from ${shpMeta.shipmentNumber}`,
          },
        });
      }

      const received = await tx.shipment.update({
        where: { id },
        data: {
          status: ShipmentStatus.RECEIVED,
          receivedAt: new Date(),
          receivedById: actor.id,
        },
      });

      const allocationIds = shpMeta.items.map((i) => i.allocationId);
      await tx.benefitAllocation.updateMany({
        where: { id: { in: allocationIds } },
        data: { status: 'AT_DEALER' },
      });

      const allocations = await tx.benefitAllocation.findMany({
        where: { id: { in: allocationIds } },
        select: { benefitRequestId: true },
      });
      await tx.benefitRequest.updateMany({
        where: { id: { in: allocations.map((a) => a.benefitRequestId) } },
        data: { status: BenefitRequestStatus.AT_DEALER },
      });

      await tx.auditLog.create({
        data: {
          actorId: actor.id,
          action: 'SHIPMENT_RECEIVED_AT_DEALER',
          entityType: 'Shipment',
          entityId: id,
          metadata: { shipmentNumber: shpMeta.shipmentNumber },
        },
      });

      const responseBody = { shipment: received };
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

  async initiateHandover(actor: AuthenticatedActor, dto: InitiateHandoverDto) {
    const allocation = await this.prisma.benefitAllocation.findUnique({
      where: { id: dto.allocationId },
      include: { workshop: true, handover: true },
    });
    if (!allocation) {
      throw new NotFoundException('Allocation not found');
    }
    await this.scopeService.assertCanAccessWorkshop(actor, allocation.workshop);

    if (allocation.status !== 'AT_DEALER') {
      throw new ConflictException(
        `Handover requires allocation AT_DEALER (current: ${allocation.status})`,
      );
    }
    if (allocation.handover) {
      throw new ConflictException('Handover already initiated for this allocation');
    }
    const dealerHubId = allocation.workshop.dealerHubId;
    if (!dealerHubId) {
      throw new ConflictException('Workshop has no assigned dealer hub');
    }

    return this.prisma.$transaction(async (tx) => {
      const balRows = await tx.$queryRaw<
        Array<{ id: string; onHandQuantity: number; reservedQuantity: number }>
      >`SELECT id, "onHandQuantity", "reservedQuantity" FROM "InventoryBalance"
        WHERE "locationType" = 'DEALER_HUB'::"InventoryLocationType"
          AND "locationId" = ${dealerHubId}::uuid
          AND "catalogItemId" = ${allocation.catalogItemId}::uuid
        FOR UPDATE`;

      const bal = balRows[0];
      if (!bal || bal.onHandQuantity - bal.reservedQuantity < allocation.quantity) {
        throw new ConflictException(
          'Insufficient available dealer hub inventory for handover',
        );
      }

      await tx.inventoryBalance.update({
        where: { id: bal.id },
        data: { reservedQuantity: { increment: allocation.quantity } },
      });

      const handover = await tx.equipmentHandover.create({
        data: {
          allocationId: allocation.id,
          workshopId: allocation.workshopId,
          dealerHubId,
          catalogItemId: allocation.catalogItemId,
          quantity: allocation.quantity,
          status: HandoverStatus.AWAITING_ACKNOWLEDGEMENT,
          initiatedById: actor.id,
          evidenceNotes: dto.evidenceNotes?.trim() || null,
        },
        include: {
          workshop: { select: { name: true, influenceId: true } },
          catalogItem: { select: { sku: true, name: true } },
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: actor.id,
          action: 'HANDOVER_INITIATED',
          entityType: 'EquipmentHandover',
          entityId: handover.id,
          metadata: { allocationId: allocation.id, workshopId: allocation.workshopId },
        },
      });

      return { handover };
    });
  }

  async listHandovers(actor: AuthenticatedActor) {
    const workshopScope = this.scopeService.buildWorkshopScopeWhere(actor);
    const handovers = await this.prisma.equipmentHandover.findMany({
      where: { workshop: workshopScope },
      include: {
        workshop: { select: { id: true, name: true, influenceId: true } },
        catalogItem: { select: { id: true, sku: true, name: true } },
        allocation: { select: { id: true, approvedTotalPaise: true, status: true } },
      },
      orderBy: { initiatedAt: 'desc' },
    });
    return { data: handovers };
  }

  async acknowledgeHandover(
    actor: AuthenticatedActor,
    handoverId: string,
    dto: AcknowledgeHandoverDto,
    idempotencyKey?: string,
  ) {
    if (!idempotencyKey?.trim()) {
      throw new BadRequestException(
        'Idempotency-Key header is required for delivery acknowledgement',
      );
    }

    const handoverMeta = await this.prisma.equipmentHandover.findUnique({
      where: { id: handoverId },
      include: { workshop: true, catalogItem: true, allocation: true },
    });
    if (!handoverMeta) {
      throw new NotFoundException('Handover record not found');
    }

    const isMechanic = actor.roleAssignments.some(
      (ra) => ra.role === Role.MECHANIC,
    );
    const isFieldRep = actor.roleAssignments.some(
      (ra) => ra.role === Role.FIELD_REP,
    );

    // Dealers cannot impersonate mechanic acknowledgement
    if (!isMechanic && !isFieldRep) {
      throw new ForbiddenException(
        'Only the workshop mechanic or an independent field representative may confirm delivery',
      );
    }

    await this.scopeService.assertCanAccessWorkshop(actor, handoverMeta.workshop);

    if (isFieldRep && !isMechanic && !dto.evidenceNotes?.trim()) {
      throw new BadRequestException(
        'Assisted field acknowledgement requires evidenceNotes',
      );
    }

    const operation = 'ACKNOWLEDGE_HANDOVER';
    const payloadHash = hashPayload({ handoverId, evidenceNotes: dto.evidenceNotes ?? null });

    return this.prisma.$transaction(async (tx) => {
      const balRows = await tx.$queryRaw<
        Array<{ id: string; onHandQuantity: number; reservedQuantity: number }>
      >`SELECT id, "onHandQuantity", "reservedQuantity" FROM "InventoryBalance"
        WHERE "locationType" = 'DEALER_HUB'::"InventoryLocationType"
          AND "locationId" = ${handoverMeta.dealerHubId}::uuid
          AND "catalogItemId" = ${handoverMeta.catalogItemId}::uuid
        FOR UPDATE`;
      const bal = balRows[0];

      const hoRows = await tx.$queryRaw<
        Array<{ id: string; status: HandoverStatus }>
      >`SELECT id, "status" FROM "EquipmentHandover" WHERE id = ${handoverId}::uuid FOR UPDATE`;
      const lockedHo = hoRows[0];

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

      if (lockedHo.status !== HandoverStatus.AWAITING_ACKNOWLEDGEMENT) {
        throw new ConflictException(
          `Handover already resolved (status: ${lockedHo.status})`,
        );
      }

      const updatedBal = await tx.inventoryBalance.update({
        where: { id: bal.id },
        data: {
          onHandQuantity: { decrement: handoverMeta.quantity },
          reservedQuantity: { decrement: handoverMeta.quantity },
        },
      });

      await tx.inventoryMovement.create({
        data: {
          locationType: InventoryLocationType.DEALER_HUB,
          locationId: handoverMeta.dealerHubId,
          catalogItemId: handoverMeta.catalogItemId,
          movementType: InventoryMovementType.HANDOVER_DELIVERY,
          quantityDelta: -handoverMeta.quantity,
          balanceAfter: updatedBal.onHandQuantity,
          referenceType: 'EQUIPMENT_HANDOVER',
          referenceId: handoverId,
          actorId: actor.id,
          notes: `Delivered to ${handoverMeta.workshop.name}`,
        },
      });

      const deliveredHo = await tx.equipmentHandover.update({
        where: { id: handoverId },
        data: {
          status: HandoverStatus.DELIVERED,
          acknowledgedById: actor.id,
          acknowledgedAt: new Date(),
          isAssistedAck: isFieldRep && !isMechanic,
          evidenceNotes: dto.evidenceNotes?.trim() || handoverMeta.evidenceNotes,
        },
      });

      await tx.benefitAllocation.update({
        where: { id: handoverMeta.allocationId },
        data: { status: 'DELIVERED' },
      });

      await tx.benefitRequest.update({
        where: { id: handoverMeta.allocation.benefitRequestId },
        data: { status: BenefitRequestStatus.DELIVERED },
      });

      // Update WorkshopEquipment exactly once if catalog item links to an EquipmentItem
      if (handoverMeta.catalogItem.equipmentItemId) {
        await tx.workshopEquipment.upsert({
          where: {
            workshopId_equipmentItemId_isRequired: {
              workshopId: handoverMeta.workshopId,
              equipmentItemId: handoverMeta.catalogItem.equipmentItemId,
              isRequired: false,
            },
          },
          update: {
            condition: EquipmentCondition.GOOD,
            quantity: { increment: handoverMeta.quantity },
            providedByUdaan: true,
            source: AssessmentSource.VERIFIED_FIELD,
            notes: `Delivered via Udaan allocation ${handoverMeta.allocationId}`,
          },
          create: {
            workshopId: handoverMeta.workshopId,
            equipmentItemId: handoverMeta.catalogItem.equipmentItemId,
            condition: EquipmentCondition.GOOD,
            quantity: handoverMeta.quantity,
            isRequired: false,
            providedByUdaan: true,
            source: AssessmentSource.VERIFIED_FIELD,
            notes: `Delivered via Udaan allocation ${handoverMeta.allocationId}`,
          },
        });
      }

      const dueDate = new Date(
        Date.now() + DEFAULT_UTILIZATION_DAYS * 24 * 60 * 60 * 1000,
      );
      const utilizationReview = await tx.utilizationReview.create({
        data: {
          allocationId: handoverMeta.allocationId,
          workshopId: handoverMeta.workshopId,
          status: UtilizationReviewStatus.PENDING,
          dueDate,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: actor.id,
          action: 'EQUIPMENT_DELIVERY_ACKNOWLEDGED',
          entityType: 'EquipmentHandover',
          entityId: handoverId,
          metadata: {
            allocationId: handoverMeta.allocationId,
            workshopId: handoverMeta.workshopId,
            utilizationReviewId: utilizationReview.id,
          },
        },
      });

      await tx.outboxEvent.create({
        data: {
          eventType: 'EquipmentDelivered',
          aggregateId: handoverMeta.allocationId,
          payload: {
            allocationId: handoverMeta.allocationId,
            workshopId: handoverMeta.workshopId,
            utilizationReviewId: utilizationReview.id,
          },
        },
      });

      const responseBody = {
        handover: deliveredHo,
        utilizationReview,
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

  async listWorkshopDeliveries(actor: AuthenticatedActor, workshopId: string) {
    const workshop = await this.prisma.workshop.findUnique({
      where: { id: workshopId },
    });
    if (!workshop) {
      throw new NotFoundException('Workshop not found');
    }
    await this.scopeService.assertCanAccessWorkshop(actor, workshop);

    const allocations = await this.prisma.benefitAllocation.findMany({
      where: { workshopId },
      include: {
        catalogItem: { select: { id: true, sku: true, name: true } },
        benefitRequest: { select: { id: true, status: true } },
        shipmentItem: {
          include: {
            shipment: {
              select: {
                id: true,
                shipmentNumber: true,
                status: true,
                trackingRef: true,
                dealerHub: { select: { name: true, city: true } },
              },
            },
          },
        },
        handover: true,
        utilizationReview: true,
      },
      orderBy: { approvedAt: 'desc' },
    });

    return { data: allocations };
  }

  async listUtilizationReviews(actor: AuthenticatedActor) {
    const workshopScope = this.scopeService.buildWorkshopScopeWhere(actor);
    const reviews = await this.prisma.utilizationReview.findMany({
      where: { workshop: workshopScope },
      include: {
        workshop: { select: { id: true, name: true, influenceId: true } },
        allocation: {
          include: { catalogItem: { select: { sku: true, name: true } } },
        },
      },
      orderBy: { dueDate: 'asc' },
    });
    return { data: reviews };
  }

  async completeUtilizationReview(
    actor: AuthenticatedActor,
    id: string,
    dto: CompleteUtilizationReviewDto,
  ) {
    const review = await this.prisma.utilizationReview.findUnique({
      where: { id },
      include: { workshop: true },
    });
    if (!review) {
      throw new NotFoundException('Utilization review not found');
    }
    await this.scopeService.assertCanAccessWorkshop(actor, review.workshop);

    if (review.status === UtilizationReviewStatus.COMPLETED) {
      throw new ConflictException('Utilization review is already completed');
    }

    const isMechanicOnly = actor.roleAssignments.every(
      (ra) => ra.role === Role.MECHANIC,
    );
    const source = isMechanicOnly
      ? AssessmentSource.SELF_REPORTED
      : AssessmentSource.VERIFIED_FIELD;

    const updated = await this.prisma.$transaction(async (tx) => {
      const res = await tx.utilizationReview.update({
        where: { id },
        data: {
          status: UtilizationReviewStatus.COMPLETED,
          equipmentCondition: dto.equipmentCondition,
          isInUse: dto.isInUse,
          usageFrequency: dto.usageFrequency.trim(),
          timeSavingsNotes: dto.timeSavingsNotes?.trim() || null,
          capabilityNotes: dto.capabilityNotes?.trim() || null,
          mechanicFeedback: dto.mechanicFeedback?.trim() || null,
          assessorId: actor.id,
          source,
          completedAt: new Date(),
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: actor.id,
          action: 'UTILIZATION_REVIEW_COMPLETED',
          entityType: 'UtilizationReview',
          entityId: id,
          metadata: { source, isInUse: dto.isInUse },
        },
      });

      return res;
    });

    return { review: updated };
  }
}
