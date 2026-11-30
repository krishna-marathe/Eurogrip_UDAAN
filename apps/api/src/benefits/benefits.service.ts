import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  BenefitRequestStatus,
  BudgetLedgerEventType,
  BudgetReservationStatus,
  EquipmentCondition,
  N2VPriorityBand,
  Prisma,
  Role,
  SupportCapTier,
  VerificationStatus,
} from '@prisma/client';
import { calculateN2VScore } from '@udaan/shared';
import * as crypto from 'crypto';
import { AuthenticatedActor } from '../common/decorators/current-user.decorator';
import { ScopeService } from '../common/guards/scope.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  ApproveBenefitRequestDto,
  CreateBenefitRequestDto,
  DecisionReasonDto,
  ListBenefitRequestsQueryDto,
  ReviewNeedAssessmentDto,
  UpdateCatalogItemDto,
} from './dto/benefit.dto';

const DEFAULT_FISCAL_YEAR = 'FY2026-27';
const DEFAULT_BUDGET_CATEGORY = 'EQUIPMENT_SUPPORT';
const DEFAULT_ANNUAL_CAP_PAISE = 100000; // ₹1,000 Growth tier default

function hashPayload(payload: unknown): string {
  return crypto
    .createHash('sha256')
    .update(JSON.stringify(payload))
    .digest('hex');
}

@Injectable()
export class BenefitsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly scopeService: ScopeService,
  ) {}

  async listCatalog(includeInactive = false) {
    const items = await this.prisma.benefitCatalogItem.findMany({
      where: includeInactive ? {} : { isActive: true },
      orderBy: [{ category: 'asc' }, { unitPricePaise: 'asc' }],
      include: {
        equipmentItem: { select: { id: true, code: true, name: true } },
      },
    });
    return { data: items };
  }

  async updateCatalogItem(
    actor: AuthenticatedActor,
    id: string,
    dto: UpdateCatalogItemDto,
  ) {
    const existing = await this.prisma.benefitCatalogItem.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException('Catalog item not found');
    }

    return this.prisma.$transaction(async (tx) => {
      const priceChanged =
        dto.unitPricePaise !== undefined &&
        dto.unitPricePaise !== existing.unitPricePaise;
      const nextVersion = priceChanged
        ? existing.currentVersion + 1
        : existing.currentVersion;

      const updated = await tx.benefitCatalogItem.update({
        where: { id },
        data: {
          ...(dto.unitPricePaise !== undefined
            ? { unitPricePaise: dto.unitPricePaise }
            : {}),
          ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
          currentVersion: nextVersion,
        },
      });

      if (priceChanged && dto.unitPricePaise !== undefined) {
        await tx.benefitCatalogVersion.create({
          data: {
            catalogItemId: id,
            version: nextVersion,
            unitPricePaise: dto.unitPricePaise,
            notes: dto.notes?.trim() || 'Catalog price updated by National Admin',
          },
        });
      }

      await tx.auditLog.create({
        data: {
          actorId: actor.id,
          action: 'CATALOG_ITEM_UPDATED',
          entityType: 'BenefitCatalogItem',
          entityId: id,
          metadata: {
            unitPricePaise: updated.unitPricePaise,
            currentVersion: nextVersion,
            isActive: updated.isActive,
          },
        },
      });

      return { item: updated };
    });
  }

  async getRecommendations(actor: AuthenticatedActor, workshopId: string) {
    const workshop = await this.prisma.workshop.findUnique({
      where: { id: workshopId },
      include: {
        equipment: { include: { equipmentItem: true } },
      },
    });
    if (!workshop) {
      throw new NotFoundException('Workshop not found');
    }
    await this.scopeService.assertCanAccessWorkshop(actor, workshop);

    const activeCatalog = await this.prisma.benefitCatalogItem.findMany({
      where: { isActive: true },
      include: { equipmentItem: true },
      orderBy: { unitPricePaise: 'asc' },
    });

    const goodEquipmentIds = new Set(
      workshop.equipment
        .filter(
          (e) => !e.isRequired && e.condition === EquipmentCondition.GOOD,
        )
        .map((e) => e.equipmentItemId),
    );

    const needsByEquipmentId = new Map(
      workshop.equipment
        .filter(
          (e) =>
            e.isRequired ||
            e.condition === EquipmentCondition.WORN ||
            e.condition === EquipmentCondition.MISSING ||
            e.condition === EquipmentCondition.DAMAGED,
        )
        .map((e) => [e.equipmentItemId, e]),
    );

    const recommendations = activeCatalog
      .filter((item) => {
        if (!item.equipmentItemId) return false;
        const needMatch = needsByEquipmentId.get(item.equipmentItemId);
        if (needMatch) return true;
        return !goodEquipmentIds.has(item.equipmentItemId);
      })
      .map((item) => {
        const needMatch = item.equipmentItemId
          ? needsByEquipmentId.get(item.equipmentItemId)
          : undefined;
        const rationale = needMatch
          ? `Matched to workshop ${needMatch.isRequired ? 'missing requirement' : `recorded ${needMatch.condition.toLowerCase()} condition`} (${needMatch.source === 'SELF_REPORTED' ? 'Self-Reported' : 'Verified Field Observation'})`
          : 'Capability gap: workshop does not currently have this item in GOOD condition.';

        return {
          catalogItem: item,
          linkedEquipmentId: needMatch?.id ?? null,
          matchType: needMatch ? 'DIRECT_NEED_MATCH' : 'CAPABILITY_GAP',
          observationSource: needMatch?.source ?? null,
          rationale,
        };
      });

    return { data: recommendations };
  }

  async listWorkshopAllocations(actor: AuthenticatedActor, workshopId: string) {
    const workshop = await this.prisma.workshop.findUnique({
      where: { id: workshopId },
    });
    if (!workshop) {
      throw new NotFoundException('Workshop not found');
    }
    await this.scopeService.assertCanAccessWorkshop(actor, workshop);

    const allocations = await this.prisma.benefitAllocation.findMany({
      where: { workshopId },
      orderBy: { approvedAt: 'desc' },
      include: {
        catalogItem: { select: { id: true, sku: true, name: true, category: true } },
        benefitRequest: { select: { id: true, status: true, reason: true } },
      },
    });
    return { data: allocations };
  }

  async createRequest(
    actor: AuthenticatedActor,
    dto: CreateBenefitRequestDto,
  ) {
    const workshop = await this.prisma.workshop.findUnique({
      where: { id: dto.workshopId },
    });
    if (!workshop) {
      throw new NotFoundException('Workshop not found');
    }
    await this.scopeService.assertCanAccessWorkshop(actor, workshop);

    if (workshop.verificationStatus !== VerificationStatus.VERIFIED) {
      throw new ConflictException(
        'Workshop must be VERIFIED before requesting functional support',
      );
    }

    const catalogItem = await this.prisma.benefitCatalogItem.findUnique({
      where: { id: dto.catalogItemId },
    });
    if (!catalogItem) {
      throw new NotFoundException('Catalog item not found');
    }
    if (!catalogItem.isActive) {
      throw new ConflictException(
        'Inactive catalog items cannot be requested',
      );
    }

    const quantity = dto.quantity ?? 1;
    const requestedTotalPaise = catalogItem.unitPricePaise * quantity;

    const created = await this.prisma.$transaction(async (tx) => {
      const req = await tx.benefitRequest.create({
        data: {
          workshopId: workshop.id,
          catalogItemId: catalogItem.id,
          catalogVersion: catalogItem.currentVersion,
          requestedUnitPricePaise: catalogItem.unitPricePaise,
          quantity,
          requestedTotalPaise,
          linkedEquipmentId: dto.linkedEquipmentId ?? null,
          reason: dto.reason.trim(),
          expectedUtilization: dto.expectedUtilization.trim(),
          expectedBenefit: dto.expectedBenefit.trim(),
          observations: dto.observations?.trim() || null,
          status: BenefitRequestStatus.SUBMITTED,
          submittedById: actor.id,
        },
        include: {
          catalogItem: { select: { id: true, sku: true, name: true, unitPricePaise: true } },
          workshop: { select: { id: true, name: true, influenceId: true } },
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: actor.id,
          action: 'BENEFIT_REQUEST_SUBMITTED',
          entityType: 'BenefitRequest',
          entityId: req.id,
          metadata: {
            workshopId: workshop.id,
            sku: catalogItem.sku,
            quantity,
            requestedTotalPaise,
          },
        },
      });

      await tx.outboxEvent.create({
        data: {
          eventType: 'BenefitRequestSubmitted',
          aggregateId: req.id,
          payload: {
            benefitRequestId: req.id,
            workshopId: workshop.id,
            regionId: workshop.regionId,
          },
        },
      });

      return req;
    });

    return { request: created };
  }

  async listRequests(
    actor: AuthenticatedActor,
    query: ListBenefitRequestsQueryDto,
  ) {
    const workshopScope = this.scopeService.buildWorkshopScopeWhere(actor);
    const filters: Prisma.BenefitRequestWhereInput[] = [
      { workshop: workshopScope },
    ];

    if (query.status) {
      filters.push({ status: query.status });
    }
    if (query.priorityBand) {
      filters.push({
        needAssessments: {
          some: { isLatest: true, priorityBand: query.priorityBand },
        },
      });
    }
    if (query.search?.trim()) {
      const q = query.search.trim();
      filters.push({
        OR: [
          { workshop: { name: { contains: q, mode: 'insensitive' } } },
          { workshop: { influenceId: { contains: q, mode: 'insensitive' } } },
          { catalogItem: { name: { contains: q, mode: 'insensitive' } } },
        ],
      });
    }

    const where: Prisma.BenefitRequestWhereInput = { AND: filters };
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;

    const [items, total] = await Promise.all([
      this.prisma.benefitRequest.findMany({
        where,
        include: {
          workshop: {
            select: {
              id: true,
              name: true,
              influenceId: true,
              category: true,
              stockingType: true,
              regionId: true,
              region: { select: { code: true, name: true } },
              cluster: { select: { code: true, name: true } },
            },
          },
          catalogItem: {
            select: {
              id: true,
              sku: true,
              name: true,
              category: true,
              unitPricePaise: true,
              currentVersion: true,
              isActive: true,
            },
          },
          needAssessments: {
            where: { isLatest: true },
            take: 1,
          },
          allocation: {
            select: {
              id: true,
              approvedTotalPaise: true,
              status: true,
              approvedAt: true,
            },
          },
        },
        orderBy: [{ createdAt: 'asc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.benefitRequest.count({ where }),
    ]);

    // Deterministic ordering by latest N2V score desc, then oldest request first
    const sorted = [...items].sort((a, b) => {
      const scoreA = a.needAssessments[0]?.computedScore ?? -1;
      const scoreB = b.needAssessments[0]?.computedScore ?? -1;
      if (scoreB !== scoreA) return scoreB - scoreA;
      return a.createdAt.getTime() - b.createdAt.getTime();
    });

    return {
      data: sorted,
      meta: { page, pageSize, total },
    };
  }

  async getRequestById(actor: AuthenticatedActor, id: string) {
    const req = await this.prisma.benefitRequest.findUnique({
      where: { id },
      include: {
        workshop: {
          include: {
            region: { select: { id: true, code: true, name: true } },
            cluster: { select: { id: true, code: true, name: true } },
            dealerHub: { select: { id: true, code: true, name: true } },
          },
        },
        catalogItem: true,
        linkedEquipment: { include: { equipmentItem: true } },
        submittedBy: { select: { id: true, username: true, displayName: true } },
        needAssessments: {
          orderBy: { assessedAt: 'desc' },
          include: {
            assessor: { select: { id: true, displayName: true } },
          },
        },
        allocation: {
          include: { reservation: true },
        },
      },
    });

    if (!req) {
      throw new NotFoundException('Benefit request not found');
    }

    await this.scopeService.assertCanAccessWorkshop(actor, req.workshop);

    const [budget, supportLimit] = await Promise.all([
      this.prisma.budget.findUnique({
        where: {
          regionId_fiscalYear_category: {
            regionId: req.workshop.regionId,
            fiscalYear: DEFAULT_FISCAL_YEAR,
            category: DEFAULT_BUDGET_CATEGORY,
          },
        },
      }),
      this.prisma.workshopSupportLimit.findUnique({
        where: {
          workshopId_fiscalYear: {
            workshopId: req.workshopId,
            fiscalYear: DEFAULT_FISCAL_YEAR,
          },
        },
      }),
    ]);

    const availablePaise = budget
      ? budget.allocatedPaise -
        budget.reservedPaise -
        budget.committedPaise -
        budget.spentPaise
      : 0;

    return {
      request: req,
      regionalBudget: budget ? { ...budget, availablePaise } : null,
      workshopSupportLimit: supportLimit ?? {
        workshopId: req.workshopId,
        fiscalYear: DEFAULT_FISCAL_YEAR,
        capTier: SupportCapTier.GROWTH,
        annualCapPaise: DEFAULT_ANNUAL_CAP_PAISE,
        usedPaise: 0,
      },
    };
  }

  async reviewRequest(
    actor: AuthenticatedActor,
    id: string,
    dto: ReviewNeedAssessmentDto,
  ) {
    const req = await this.prisma.benefitRequest.findUnique({
      where: { id },
      include: { workshop: true },
    });
    if (!req) {
      throw new NotFoundException('Benefit request not found');
    }
    await this.scopeService.assertCanAccessWorkshop(actor, req.workshop);

    if (
      req.status !== BenefitRequestStatus.SUBMITTED &&
      req.status !== BenefitRequestStatus.UNDER_REVIEW
    ) {
      throw new ConflictException(
        `Cannot assess request in status ${req.status}`,
      );
    }

    const priorAllocationsCount = await this.prisma.benefitAllocation.count({
      where: {
        workshopId: req.workshopId,
        status: { not: 'CANCELLED' },
      },
    });

    const n2v = calculateN2VScore({
      need: dto.need,
      utilization: dto.utilization,
      businessImpact: dto.businessImpact,
      costEffectiveness: dto.costEffectiveness,
      priorHistory:
        dto.priorHistory ?? (priorAllocationsCount === 0 ? 3 : undefined),
    });

    const priorityBand = n2v.tier as N2VPriorityBand;

    const assessment = await this.prisma.$transaction(async (tx) => {
      await tx.needAssessment.updateMany({
        where: { benefitRequestId: id, isLatest: true },
        data: { isLatest: false },
      });

      const created = await tx.needAssessment.create({
        data: {
          benefitRequestId: id,
          workshopAssessmentId: dto.workshopAssessmentId ?? null,
          assessorId: actor.id,
          need: dto.need,
          utilization: dto.utilization,
          businessImpact: dto.businessImpact,
          costEffectiveness: dto.costEffectiveness,
          priorHistory: n2v.normalizedHistory,
          computedScore: n2v.score,
          priorityBand,
          ruleVersion: 'N2V-v1.0',
          rationale: dto.rationale.trim(),
          isLatest: true,
        },
        include: {
          assessor: { select: { id: true, displayName: true } },
        },
      });

      await tx.benefitRequest.update({
        where: { id },
        data: {
          status: BenefitRequestStatus.UNDER_REVIEW,
          reviewedById: actor.id,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: actor.id,
          action: 'BENEFIT_REQUEST_ASSESSED',
          entityType: 'BenefitRequest',
          entityId: id,
          metadata: {
            computedScore: n2v.score,
            priorityBand,
            normalizedHistory: n2v.normalizedHistory,
          },
        },
      });

      return created;
    });

    return { assessment };
  }

  async approveRequest(
    actor: AuthenticatedActor,
    id: string,
    dto: ApproveBenefitRequestDto,
    idempotencyKey: string | undefined,
  ) {
    if (!idempotencyKey?.trim()) {
      throw new BadRequestException(
        'Idempotency-Key header is required for approval',
      );
    }

    const requestMeta = await this.prisma.benefitRequest.findUnique({
      where: { id },
      include: { workshop: true },
    });
    if (!requestMeta) {
      throw new NotFoundException('Benefit request not found');
    }

    await this.scopeService.assertCanAccessWorkshop(actor, requestMeta.workshop);

    // Separation of duties: submitter cannot approve own financial request
    if (
      requestMeta.submittedById === actor.id &&
      !actor.roleAssignments.some((ra) => ra.role === Role.NATIONAL_ADMIN)
    ) {
      throw new ForbiddenException(
        'Separation of duties: submitter cannot approve their own benefit request',
      );
    }

    const operation = 'APPROVE_BENEFIT_REQUEST';
    const payloadHash = hashPayload({
      id,
      overrideReason: dto.overrideReason?.trim() || null,
      acknowledgePriceChange: Boolean(dto.acknowledgePriceChange),
    });

    return this.prisma.$transaction(async (tx) => {
      // 1. Lock Budget first (consistent lock order: Budget -> WorkshopSupportLimit -> BenefitRequest)
      const budgetRows = await tx.$queryRaw<
        Array<{
          id: string;
          allocatedPaise: number;
          reservedPaise: number;
          committedPaise: number;
          spentPaise: number;
        }>
      >`SELECT id, "allocatedPaise", "reservedPaise", "committedPaise", "spentPaise"
        FROM "Budget"
        WHERE "regionId" = ${requestMeta.workshop.regionId}::uuid
          AND "fiscalYear" = ${DEFAULT_FISCAL_YEAR}
          AND "category" = ${DEFAULT_BUDGET_CATEGORY}
        FOR UPDATE`;

      const budget = budgetRows[0];
      if (!budget) {
        throw new ConflictException(
          'No active regional equipment budget configured for this region',
        );
      }

      // 2. Ensure & Lock WorkshopSupportLimit
      await tx.$executeRaw`
        INSERT INTO "WorkshopSupportLimit" ("id", "workshopId", "fiscalYear", "capTier", "annualCapPaise", "usedPaise", "createdAt", "updatedAt")
        VALUES (gen_random_uuid(), ${requestMeta.workshopId}::uuid, ${DEFAULT_FISCAL_YEAR}, 'GROWTH'::"SupportCapTier", ${DEFAULT_ANNUAL_CAP_PAISE}, 0, NOW(), NOW())
        ON CONFLICT ("workshopId", "fiscalYear") DO NOTHING
      `;

      const limitRows = await tx.$queryRaw<
        Array<{ id: string; annualCapPaise: number; usedPaise: number }>
      >`SELECT id, "annualCapPaise", "usedPaise"
        FROM "WorkshopSupportLimit"
        WHERE "workshopId" = ${requestMeta.workshopId}::uuid
          AND "fiscalYear" = ${DEFAULT_FISCAL_YEAR}
        FOR UPDATE`;
      const supportLimit = limitRows[0];

      // 3. Lock BenefitRequest
      const reqRows = await tx.$queryRaw<
        Array<{
          id: string;
          status: BenefitRequestStatus;
          catalogItemId: string;
          catalogVersion: number;
          requestedUnitPricePaise: number;
          quantity: number;
        }>
      >`SELECT id, "status", "catalogItemId", "catalogVersion", "requestedUnitPricePaise", "quantity"
        FROM "BenefitRequest"
        WHERE id = ${id}::uuid
        FOR UPDATE`;
      const lockedReq = reqRows[0];

      // 4. Check IdempotencyRecord AFTER acquiring locks so concurrent retries serialize safely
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

      // 5. Revalidate state and N2V assessment
      if (lockedReq.status !== BenefitRequestStatus.UNDER_REVIEW) {
        throw new ConflictException(
          `Request cannot be approved from status ${lockedReq.status}; must be UNDER_REVIEW`,
        );
      }

      const latestAssessment = await tx.needAssessment.findFirst({
        where: { benefitRequestId: id, isLatest: true },
      });
      if (!latestAssessment) {
        throw new ConflictException(
          'Request requires a completed Needs-to-Value assessment before approval',
        );
      }

      if (
        latestAssessment.priorityBand === N2VPriorityBand.LOW &&
        !dto.overrideReason?.trim()
      ) {
        throw new BadRequestException(
          'An overrideReason is required to approve a LOW priority request',
        );
      }

      // 6. Retrieve authoritative catalog item & detect stale price changes
      const catalogItem = await tx.benefitCatalogItem.findUniqueOrThrow({
        where: { id: lockedReq.catalogItemId },
      });
      if (!catalogItem.isActive) {
        throw new ConflictException(
          'Inactive catalog items cannot be allocated',
        );
      }

      if (
        (catalogItem.unitPricePaise !== lockedReq.requestedUnitPricePaise ||
          catalogItem.currentVersion !== lockedReq.catalogVersion) &&
        !dto.acknowledgePriceChange
      ) {
        throw new ConflictException(
          'Catalog price changed since request submission; acknowledgePriceChange or re-review required',
        );
      }

      const approvedTotalPaise = catalogItem.unitPricePaise * lockedReq.quantity;

      // 7. Validate annual workshop cap
      if (
        supportLimit.usedPaise + approvedTotalPaise >
        supportLimit.annualCapPaise
      ) {
        throw new ConflictException(
          `Approval exceeds workshop annual support cap (used: ${supportLimit.usedPaise}, cap: ${supportLimit.annualCapPaise}, requested: ${approvedTotalPaise})`,
        );
      }

      // 8. Validate regional budget available funds
      const availableBefore =
        budget.allocatedPaise -
        budget.reservedPaise -
        budget.committedPaise -
        budget.spentPaise;
      if (availableBefore < approvedTotalPaise) {
        throw new ConflictException(
          `Insufficient regional budget (available: ${availableBefore} paise, required: ${approvedTotalPaise} paise)`,
        );
      }

      // 9. Atomic allocation, reservation, ledger, cap update, and status transition
      const allocation = await tx.benefitAllocation.create({
        data: {
          benefitRequestId: id,
          workshopId: requestMeta.workshopId,
          catalogItemId: catalogItem.id,
          catalogVersion: catalogItem.currentVersion,
          unitPricePaise: catalogItem.unitPricePaise,
          quantity: lockedReq.quantity,
          approvedTotalPaise,
          approvedById: actor.id,
          status: 'AWAITING_PROCUREMENT',
        },
      });

      const reservation = await tx.budgetReservation.create({
        data: {
          budgetId: budget.id,
          allocationId: allocation.id,
          amountPaise: approvedTotalPaise,
          status: BudgetReservationStatus.RESERVED,
        },
      });

      await tx.budget.update({
        where: { id: budget.id },
        data: { reservedPaise: { increment: approvedTotalPaise } },
      });

      await tx.workshopSupportLimit.update({
        where: { id: supportLimit.id },
        data: { usedPaise: { increment: approvedTotalPaise } },
      });

      const availableAfter = availableBefore - approvedTotalPaise;
      await tx.budgetLedger.create({
        data: {
          budgetId: budget.id,
          eventType: BudgetLedgerEventType.RESERVE,
          amountPaise: approvedTotalPaise,
          balanceAfterPaise: availableAfter,
          referenceType: 'BENEFIT_ALLOCATION',
          referenceId: allocation.id,
          actorId: actor.id,
          notes: `Reserved for ${catalogItem.sku} (${requestMeta.workshop.name})`,
        },
      });

      const updatedRequest = await tx.benefitRequest.update({
        where: { id },
        data: {
          status: BenefitRequestStatus.APPROVED,
          approvedById: actor.id,
          statusReason: dto.overrideReason?.trim() || null,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: actor.id,
          action: 'BENEFIT_REQUEST_APPROVED',
          entityType: 'BenefitRequest',
          entityId: id,
          metadata: {
            allocationId: allocation.id,
            reservationId: reservation.id,
            approvedTotalPaise,
            availableAfter,
            overrideReason: dto.overrideReason?.trim() || null,
          },
        },
      });

      await tx.outboxEvent.create({
        data: {
          eventType: 'BenefitRequestApproved',
          aggregateId: id,
          payload: {
            benefitRequestId: id,
            allocationId: allocation.id,
            workshopId: requestMeta.workshopId,
            approvedTotalPaise,
          },
        },
      });

      const responseBody = {
        request: updatedRequest,
        allocation,
        reservation,
        budgetAvailablePaise: availableAfter,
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

  async waitlistOrReject(
    actor: AuthenticatedActor,
    id: string,
    targetStatus: 'WAITLISTED' | 'REJECTED',
    dto: DecisionReasonDto,
  ) {
    const req = await this.prisma.benefitRequest.findUnique({
      where: { id },
      include: { workshop: true },
    });
    if (!req) {
      throw new NotFoundException('Benefit request not found');
    }
    await this.scopeService.assertCanAccessWorkshop(actor, req.workshop);

    if (
      req.status !== BenefitRequestStatus.SUBMITTED &&
      req.status !== BenefitRequestStatus.UNDER_REVIEW &&
      req.status !== BenefitRequestStatus.WAITLISTED
    ) {
      throw new ConflictException(
        `Cannot transition request from ${req.status} to ${targetStatus}`,
      );
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const next = await tx.benefitRequest.update({
        where: { id },
        data: {
          status: targetStatus,
          reviewedById: actor.id,
          statusReason: dto.reason.trim(),
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: actor.id,
          action: `BENEFIT_REQUEST_${targetStatus}`,
          entityType: 'BenefitRequest',
          entityId: id,
          metadata: { reason: dto.reason.trim() },
        },
      });

      return next;
    });

    return { request: updated };
  }

  async cancelRequest(
    actor: AuthenticatedActor,
    id: string,
    dto: DecisionReasonDto,
    idempotencyKey: string | undefined,
  ) {
    if (!idempotencyKey?.trim()) {
      throw new BadRequestException(
        'Idempotency-Key header is required for cancellation',
      );
    }

    const reqMeta = await this.prisma.benefitRequest.findUnique({
      where: { id },
      include: { workshop: true },
    });
    if (!reqMeta) {
      throw new NotFoundException('Benefit request not found');
    }
    await this.scopeService.assertCanAccessWorkshop(actor, reqMeta.workshop);

    const operation = 'CANCEL_BENEFIT_REQUEST';
    const payloadHash = hashPayload({ id, reason: dto.reason.trim() });

    return this.prisma.$transaction(async (tx) => {
      // Consistent lock order: Budget -> WorkshopSupportLimit -> BenefitRequest
      const budgetRows = await tx.$queryRaw<
        Array<{
          id: string;
          allocatedPaise: number;
          reservedPaise: number;
          committedPaise: number;
          spentPaise: number;
        }>
      >`SELECT id, "allocatedPaise", "reservedPaise", "committedPaise", "spentPaise"
        FROM "Budget"
        WHERE "regionId" = ${reqMeta.workshop.regionId}::uuid
          AND "fiscalYear" = ${DEFAULT_FISCAL_YEAR}
          AND "category" = ${DEFAULT_BUDGET_CATEGORY}
        FOR UPDATE`;
      const budget = budgetRows[0];

      const limitRows = await tx.$queryRaw<
        Array<{ id: string; usedPaise: number }>
      >`SELECT id, "usedPaise"
        FROM "WorkshopSupportLimit"
        WHERE "workshopId" = ${reqMeta.workshopId}::uuid
          AND "fiscalYear" = ${DEFAULT_FISCAL_YEAR}
        FOR UPDATE`;
      const supportLimit = limitRows[0];

      const reqRows = await tx.$queryRaw<
        Array<{ id: string; status: BenefitRequestStatus }>
      >`SELECT id, "status" FROM "BenefitRequest" WHERE id = ${id}::uuid FOR UPDATE`;
      const lockedReq = reqRows[0];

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
        lockedReq.status !== BenefitRequestStatus.SUBMITTED &&
        lockedReq.status !== BenefitRequestStatus.UNDER_REVIEW &&
        lockedReq.status !== BenefitRequestStatus.WAITLISTED &&
        lockedReq.status !== BenefitRequestStatus.APPROVED
      ) {
        throw new ConflictException(
          `Cannot cancel request in status ${lockedReq.status}`,
        );
      }

      let releasedAmountPaise = 0;

      if (lockedReq.status === BenefitRequestStatus.APPROVED) {
        const allocation = await tx.benefitAllocation.findUnique({
          where: { benefitRequestId: id },
          include: { reservation: true },
        });
        if (
          !allocation ||
          !allocation.reservation ||
          allocation.reservation.status !== BudgetReservationStatus.RESERVED
        ) {
          throw new ConflictException(
            'Reservation is not in a releasable RESERVED state',
          );
        }

        releasedAmountPaise = allocation.reservation.amountPaise;

        await tx.budgetReservation.update({
          where: { id: allocation.reservation.id },
          data: {
            status: BudgetReservationStatus.RELEASED,
            releasedAt: new Date(),
          },
        });

        await tx.benefitAllocation.update({
          where: { id: allocation.id },
          data: { status: 'CANCELLED' },
        });

        if (budget) {
          await tx.budget.update({
            where: { id: budget.id },
            data: { reservedPaise: { decrement: releasedAmountPaise } },
          });

          const availableAfter =
            budget.allocatedPaise -
            (budget.reservedPaise - releasedAmountPaise) -
            budget.committedPaise -
            budget.spentPaise;

          await tx.budgetLedger.create({
            data: {
              budgetId: budget.id,
              eventType: BudgetLedgerEventType.RELEASE,
              amountPaise: releasedAmountPaise,
              balanceAfterPaise: availableAfter,
              referenceType: 'BENEFIT_CANCELLATION',
              referenceId: allocation.id,
              actorId: actor.id,
              notes: `Released reservation on cancellation: ${dto.reason.trim()}`,
            },
          });
        }

        if (supportLimit) {
          await tx.workshopSupportLimit.update({
            where: { id: supportLimit.id },
            data: {
              usedPaise: Math.max(
                0,
                supportLimit.usedPaise - releasedAmountPaise,
              ),
            },
          });
        }
      }

      const cancelled = await tx.benefitRequest.update({
        where: { id },
        data: {
          status: BenefitRequestStatus.CANCELLED,
          statusReason: dto.reason.trim(),
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: actor.id,
          action: 'BENEFIT_REQUEST_CANCELLED',
          entityType: 'BenefitRequest',
          entityId: id,
          metadata: {
            releasedAmountPaise,
            reason: dto.reason.trim(),
          },
        },
      });

      const responseBody = {
        request: cancelled,
        releasedAmountPaise,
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
