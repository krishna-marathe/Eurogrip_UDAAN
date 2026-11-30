import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  AdvocacyEventType,
  AvailabilityStatus,
  FulfilmentStatus,
  Prisma,
  PurchaseSourceType,
  PurchaseStatus,
  ReferralStatus,
  RiskFlagSeverity,
  Role,
  ScopeType,
  StockingType,
  VerificationStatus,
} from '@prisma/client';
import * as crypto from 'crypto';
import { AuthenticatedActor } from '../common/decorators/current-user.decorator';
import { ScopeService } from '../common/guards/scope.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  ConfirmAvailabilityDto,
  ConfirmFulfilmentDto,
  CreateFulfilmentRequestDto,
  CreateReferralDto,
  PurchaseDecisionDto,
  ReversePurchaseDto,
  SubmitTyrePurchaseDto,
} from './dto/advocacy.dto';

const REFERRAL_VALIDITY_DAYS = Number(process.env.REFERRAL_VALIDITY_DAYS || 14);
const DEFAULT_FINANCIAL_YEAR = 'FY2026-27';

function sha256(val: string): string {
  return crypto.createHash('sha256').update(val).digest('hex');
}

function normalizeInvoice(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
}

function haversineKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

@Injectable()
export class AdvocacyService {
  private readonly publicLookupHits = new Map<string, number[]>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly scopeService: ScopeService,
  ) {}

  checkPublicRateLimit(ip: string): void {
    const now = Date.now();
    const windowMs = 60_000;
    const maxHits = 60;
    const hits = (this.publicLookupHits.get(ip) ?? []).filter(
      (ts) => now - ts < windowMs,
    );
    if (hits.length >= maxHits) {
      throw new HttpException(
        'Too many referral lookup requests; please retry shortly',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    hits.push(now);
    this.publicLookupHits.set(ip, hits);
  }

  async listProducts() {
    const products = await this.prisma.product.findMany({
      where: { isActive: true },
      orderBy: [{ vehicleCategory: 'asc' }, { name: 'asc' }],
    });
    return { data: products };
  }

  async getProductById(id: string) {
    const product = await this.prisma.product.findUnique({ where: { id } });
    if (!product) throw new NotFoundException('Product not found');
    return { product };
  }

  async findNearbyDealers(lat?: number, lng?: number, productId?: string) {
    const hubs = await this.prisma.dealerHub.findMany({
      include: {
        region: { select: { name: true } },
        availabilities: productId ? { where: { productId } } : true,
      },
      orderBy: { name: 'asc' },
    });

    const mapped = hubs.map((h) => {
      const distKm =
        lat !== undefined &&
        lng !== undefined &&
        h.latitude !== null &&
        h.longitude !== null
          ? Number(haversineKm(lat, lng, h.latitude, h.longitude).toFixed(1))
          : null;

      const avail = productId ? h.availabilities[0] : undefined;
      return {
        id: h.id,
        name: h.name,
        city: h.city,
        regionName: h.region.name,
        straightLineDistanceKm: distKm,
        distanceNote:
          distKm !== null
            ? 'Approximate straight-line distance (demo)'
            : null,
        availabilityStatus: avail?.status ?? AvailabilityStatus.NOT_CONFIRMED,
        availabilityConfirmedAt: avail?.confirmedAt ?? null,
      };
    });

    mapped.sort((a, b) => {
      if (a.straightLineDistanceKm === null) return 1;
      if (b.straightLineDistanceKm === null) return -1;
      return a.straightLineDistanceKm - b.straightLineDistanceKm;
    });

    return { data: mapped };
  }

  async confirmDealerAvailability(
    actor: AuthenticatedActor,
    dealerHubId: string,
    dto: ConfirmAvailabilityDto,
  ) {
    const hub = await this.prisma.dealerHub.findUnique({
      where: { id: dealerHubId },
    });
    if (!hub) throw new NotFoundException('Dealer hub not found');

    const dealerHubIds = this.scopeService.getScopedIds(
      actor,
      ScopeType.DEALER_HUB,
    );
    const isDealer = actor.roleAssignments.some(
      (ra) => ra.role === Role.DEALER,
    );
    if (isDealer && !dealerHubIds.includes(dealerHubId)) {
      throw new ForbiddenException(
        'Access denied: cannot update availability for another dealer hub',
      );
    }
    if (!isDealer) {
      this.scopeService.assertRegionAccess(actor, hub.regionId);
    }

    const product = await this.prisma.product.findUnique({
      where: { id: dto.productId },
    });
    if (!product || !product.isActive) {
      throw new BadRequestException('Invalid or inactive product');
    }

    const record = await this.prisma.dealerProductAvailability.upsert({
      where: {
        dealerHubId_productId: { dealerHubId, productId: dto.productId },
      },
      update: {
        status: dto.status,
        confirmedById: actor.id,
        confirmedAt: new Date(),
        notes: dto.notes?.trim() || null,
      },
      create: {
        dealerHubId,
        productId: dto.productId,
        status: dto.status,
        confirmedById: actor.id,
        confirmedAt: new Date(),
        notes: dto.notes?.trim() || null,
      },
    });

    return { availability: record };
  }

  async createReferral(actor: AuthenticatedActor, dto: CreateReferralDto) {
    const workshop = await this.prisma.workshop.findUnique({
      where: { id: dto.workshopId },
    });
    if (!workshop) throw new NotFoundException('Workshop not found');
    await this.scopeService.assertCanAccessWorkshop(actor, workshop);

    if (workshop.verificationStatus !== VerificationStatus.VERIFIED) {
      throw new ConflictException(
        'Only verified workshops can generate customer referrals',
      );
    }

    const rawToken = crypto.randomBytes(16).toString('hex'); // 128-bit entropy
    const tokenHash = sha256(rawToken);
    const shortCode = crypto.randomBytes(4).toString('hex').toUpperCase();
    const expiresAt = new Date(
      Date.now() + REFERRAL_VALIDITY_DAYS * 24 * 60 * 60 * 1000,
    );

    const referral = await this.prisma.$transaction(async (tx) => {
      const created = await tx.referral.create({
        data: {
          workshopId: workshop.id,
          createdById: actor.id,
          tokenHash,
          shortCode,
          vehicleCategory: dto.vehicleCategory ?? null,
          tyrePosition: dto.tyrePosition?.trim() || null,
          requestedTyreSize: dto.requestedTyreSize?.trim() || null,
          requestedProductId: dto.requestedProductId ?? null,
          preferredDealerHubId:
            dto.preferredDealerHubId ?? workshop.dealerHubId,
          status: ReferralStatus.CREATED,
          expiresAt,
        },
      });

      await tx.referralEvent.create({
        data: {
          referralId: created.id,
          eventType: 'CREATED',
          actorId: actor.id,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: actor.id,
          action: 'REFERRAL_CREATED',
          entityType: 'Referral',
          entityId: created.id,
          metadata: {
            workshopId: workshop.id,
            shortCode,
            expiresAt,
          },
        },
      });

      return created;
    });

    const publicBase = process.env.PUBLIC_BASE_URL || 'http://localhost:5173';
    return {
      referral,
      rawToken,
      publicUrl: `${publicBase}/r/${rawToken}`,
    };
  }

  async listReferrals(actor: AuthenticatedActor) {
    const isDealer = actor.roleAssignments.some(
      (ra) => ra.role === Role.DEALER,
    );
    const dealerHubIds = this.scopeService.getScopedIds(
      actor,
      ScopeType.DEALER_HUB,
    );

    const where: Prisma.ReferralWhereInput = isDealer
      ? {
          OR: [
            { preferredDealerHubId: { in: dealerHubIds } },
            {
              fulfilmentRequests: {
                some: { dealerHubId: { in: dealerHubIds } },
              },
            },
          ],
        }
      : { workshop: this.scopeService.buildWorkshopScopeWhere(actor) };

    const referrals = await this.prisma.referral.findMany({
      where,
      select: {
        id: true,
        shortCode: true,
        status: true,
        vehicleCategory: true,
        tyrePosition: true,
        requestedTyreSize: true,
        requestedProductId: true,
        expiresAt: true,
        createdAt: true,
        workshop: {
          select: {
            id: true,
            name: true,
            influenceId: true,
            city: true,
            stockingType: true,
          },
        },
        purchase: {
          select: { id: true, status: true, totalTyreUnits: true },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });

    return { data: referrals };
  }

  async getReferralById(actor: AuthenticatedActor, id: string) {
    const referral = await this.prisma.referral.findUnique({
      where: { id },
      include: {
        workshop: true,
        events: { orderBy: { createdAt: 'desc' } },
        fulfilmentRequests: {
          include: { dealerHub: { select: { name: true, city: true } } },
        },
        purchase: {
          select: { id: true, status: true, totalTyreUnits: true },
        },
      },
    });
    if (!referral) throw new NotFoundException('Referral not found');

    const dealerHubIds = this.scopeService.getScopedIds(
      actor,
      ScopeType.DEALER_HUB,
    );
    const isScopedDealer =
      (referral.preferredDealerHubId &&
        dealerHubIds.includes(referral.preferredDealerHubId)) ||
      referral.fulfilmentRequests.some((fr) =>
        dealerHubIds.includes(fr.dealerHubId),
      );

    if (!isScopedDealer) {
      await this.scopeService.assertCanAccessWorkshop(actor, referral.workshop);
    }

    return {
      referral: {
        ...referral,
        tokenHash: undefined,
      },
    };
  }

  async lookupPublicReferral(rawToken: string) {
    const tokenHash = sha256(rawToken.trim());
    const referral = await this.prisma.referral.findUnique({
      where: { tokenHash },
      include: {
        workshop: {
          select: {
            name: true,
            influenceId: true,
            city: true,
            latitude: true,
            longitude: true,
          },
        },
      },
    });

    if (!referral) {
      throw new NotFoundException('Referral link is invalid or unavailable');
    }

    const isExpired = referral.expiresAt < new Date();
    const effectiveStatus =
      isExpired &&
      (referral.status === ReferralStatus.CREATED ||
        referral.status === ReferralStatus.PRESENTED)
        ? ReferralStatus.EXPIRED
        : referral.status;

    if (
      !isExpired &&
      referral.status === ReferralStatus.CREATED
    ) {
      await this.prisma.$transaction(async (tx) => {
        await tx.referral.update({
          where: { id: referral.id },
          data: { status: ReferralStatus.PRESENTED },
        });
        await tx.referralEvent.create({
          data: { referralId: referral.id, eventType: 'PRESENTED' },
        });
      });
    }

    const nearbyDealers = await this.findNearbyDealers(
      referral.workshop.latitude ?? undefined,
      referral.workshop.longitude ?? undefined,
      referral.requestedProductId ?? undefined,
    );

    // Minimal public payload only (no phone, assessments, budgets, or invoices)
    return {
      referral: {
        shortCode: referral.shortCode,
        status: effectiveStatus,
        isExpired,
        expiresAt: referral.expiresAt,
        vehicleCategory: referral.vehicleCategory,
        tyrePosition: referral.tyrePosition,
        requestedTyreSize: referral.requestedTyreSize,
        workshopName: referral.workshop.name,
        workshopInfluenceId: referral.workshop.influenceId,
        workshopCity: referral.workshop.city,
        compatibilityDisclaimer:
          'Compatibility and fitment must be confirmed by a qualified dealer or technician before purchase. Customer dealer and brand choice remain completely voluntary.',
      },
      participatingDealers: nearbyDealers.data,
    };
  }

  async cancelReferral(actor: AuthenticatedActor, id: string) {
    const referral = await this.prisma.referral.findUnique({
      where: { id },
      include: { workshop: true },
    });
    if (!referral) throw new NotFoundException('Referral not found');
    await this.scopeService.assertCanAccessWorkshop(actor, referral.workshop);

    if (
      referral.status !== ReferralStatus.CREATED &&
      referral.status !== ReferralStatus.PRESENTED
    ) {
      throw new ConflictException(
        `Cannot cancel referral in status ${referral.status}`,
      );
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const next = await tx.referral.update({
        where: { id },
        data: { status: ReferralStatus.CANCELLED },
      });
      await tx.referralEvent.create({
        data: {
          referralId: id,
          eventType: 'CANCELLED',
          actorId: actor.id,
        },
      });
      return next;
    });
    return { referral: updated };
  }

  async replaceReferralToken(actor: AuthenticatedActor, id: string) {
    const existing = await this.prisma.referral.findUnique({
      where: { id },
      include: { workshop: true },
    });
    if (!existing) throw new NotFoundException('Referral not found');
    await this.scopeService.assertCanAccessWorkshop(actor, existing.workshop);

    if (
      existing.status !== ReferralStatus.CREATED &&
      existing.status !== ReferralStatus.PRESENTED
    ) {
      throw new ConflictException(
        `Only unused referrals can be replaced (current: ${existing.status})`,
      );
    }

    const rawToken = crypto.randomBytes(16).toString('hex');
    const tokenHash = sha256(rawToken);
    const shortCode = crypto.randomBytes(4).toString('hex').toUpperCase();
    const expiresAt = new Date(
      Date.now() + REFERRAL_VALIDITY_DAYS * 24 * 60 * 60 * 1000,
    );

    const replacement = await this.prisma.$transaction(async (tx) => {
      const created = await tx.referral.create({
        data: {
          workshopId: existing.workshopId,
          createdById: actor.id,
          tokenHash,
          shortCode,
          vehicleCategory: existing.vehicleCategory,
          tyrePosition: existing.tyrePosition,
          requestedTyreSize: existing.requestedTyreSize,
          requestedProductId: existing.requestedProductId,
          preferredDealerHubId: existing.preferredDealerHubId,
          status: ReferralStatus.CREATED,
          expiresAt,
        },
      });

      await tx.referral.update({
        where: { id },
        data: {
          status: ReferralStatus.CANCELLED,
          replacedById: created.id,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: actor.id,
          action: 'REFERRAL_TOKEN_REPLACED',
          entityType: 'Referral',
          entityId: id,
          metadata: { newReferralId: created.id },
        },
      });

      return created;
    });

    const publicBase = process.env.PUBLIC_BASE_URL || 'http://localhost:5173';
    return {
      referral: replacement,
      rawToken,
      publicUrl: `${publicBase}/r/${rawToken}`,
    };
  }

  async createFulfilmentRequest(
    actor: AuthenticatedActor,
    dto: CreateFulfilmentRequestDto,
  ) {
    const referral = await this.prisma.referral.findUnique({
      where: { id: dto.referralId },
    });
    if (!referral) throw new NotFoundException('Referral not found');

    const hub = await this.prisma.dealerHub.findUnique({
      where: { id: dto.dealerHubId },
    });
    if (!hub) throw new BadRequestException('Invalid dealerHubId');

    const req = await this.prisma.fulfilmentRequest.create({
      data: {
        referralId: referral.id,
        dealerHubId: hub.id,
        productId: dto.productId ?? referral.requestedProductId,
        quantity: dto.quantity ?? 1,
        availabilityStatus: AvailabilityStatus.NOT_CONFIRMED,
        fulfilmentStatus: FulfilmentStatus.REQUESTED,
      },
    });

    await this.prisma.auditLog.create({
      data: {
        actorId: actor.id,
        action: 'FULFILMENT_REQUEST_CREATED',
        entityType: 'FulfilmentRequest',
        entityId: req.id,
        metadata: { referralId: referral.id, dealerHubId: hub.id },
      },
    });

    return { fulfilmentRequest: req };
  }

  async listFulfilmentRequests(actor: AuthenticatedActor) {
    const dealerHubIds = this.scopeService.getScopedIds(
      actor,
      ScopeType.DEALER_HUB,
    );
    const isNational = this.scopeService.hasNationalScope(actor);

    const reqs = await this.prisma.fulfilmentRequest.findMany({
      where: isNational ? {} : { dealerHubId: { in: dealerHubIds } },
      include: {
        dealerHub: { select: { id: true, name: true, city: true } },
        referral: {
          select: {
            id: true,
            shortCode: true,
            status: true,
            requestedTyreSize: true,
            vehicleCategory: true,
            workshop: { select: { name: true, influenceId: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
    return { data: reqs };
  }

  async confirmFulfilmentRequest(
    actor: AuthenticatedActor,
    id: string,
    dto: ConfirmFulfilmentDto,
  ) {
    const fr = await this.prisma.fulfilmentRequest.findUnique({
      where: { id },
      include: { dealerHub: true },
    });
    if (!fr) throw new NotFoundException('Fulfilment request not found');

    const dealerHubIds = this.scopeService.getScopedIds(
      actor,
      ScopeType.DEALER_HUB,
    );
    const isDealer = actor.roleAssignments.some(
      (ra) => ra.role === Role.DEALER,
    );
    if (isDealer && !dealerHubIds.includes(fr.dealerHubId)) {
      throw new ForbiddenException(
        'Access denied: fulfilment request belongs to another dealer hub',
      );
    }

    const nextFulfilmentStatus =
      dto.availabilityStatus === AvailabilityStatus.CONFIRMED_AVAILABLE
        ? FulfilmentStatus.CONFIRMED
        : FulfilmentStatus.UNAVAILABLE;

    const updated = await this.prisma.fulfilmentRequest.update({
      where: { id },
      data: {
        availabilityStatus: dto.availabilityStatus,
        fulfilmentStatus: nextFulfilmentStatus,
        confirmedById: actor.id,
        confirmedAt: new Date(),
        notes: dto.notes?.trim() || null,
      },
    });

    return { fulfilmentRequest: updated };
  }

  async submitPurchase(
    actor: AuthenticatedActor,
    dto: SubmitTyrePurchaseDto,
    idempotencyKey?: string,
  ) {
    if (!idempotencyKey?.trim()) {
      throw new BadRequestException(
        'Idempotency-Key header is required for purchase submission',
      );
    }

    const invoiceNormalized = normalizeInvoice(dto.invoiceNumber);
    if (!invoiceNormalized) {
      throw new BadRequestException('Invalid invoice number');
    }

    // Determine AuthorizedSeller from authenticated actor
    let seller;
    let workshopId: string;

    if (dto.sourceType === PurchaseSourceType.STOCKING_SELF_SALE) {
      if (!dto.workshopId) {
        throw new BadRequestException(
          'workshopId is required for stocking self-sale',
        );
      }
      const workshop = await this.prisma.workshop.findUnique({
        where: { id: dto.workshopId },
      });
      if (!workshop) throw new NotFoundException('Workshop not found');
      await this.scopeService.assertCanAccessWorkshop(actor, workshop);

      if (
        workshop.verificationStatus !== VerificationStatus.VERIFIED ||
        workshop.stockingType !== StockingType.STOCKING
      ) {
        throw new ForbiddenException(
          'Only verified STOCKING workshops can submit self-sales',
        );
      }

      seller = await this.prisma.authorizedSeller.findUnique({
        where: { workshopId: workshop.id },
      });
      if (!seller || !seller.isActive) {
        throw new ForbiddenException(
          'Workshop is not an explicitly authorized seller',
        );
      }
      workshopId = workshop.id;
    } else {
      // NON_STOCKING_REFERRAL
      if (!dto.referralToken && !dto.referralShortCode) {
        throw new BadRequestException(
          'referralToken or referralShortCode is required for referral purchase',
        );
      }
      const dealerHubIds = this.scopeService.getScopedIds(
        actor,
        ScopeType.DEALER_HUB,
      );
      if (dealerHubIds.length === 0) {
        throw new ForbiddenException(
          'Only authorized dealer hub actors can submit referral purchases',
        );
      }
      seller = await this.prisma.authorizedSeller.findUnique({
        where: { dealerHubId: dealerHubIds[0] },
      });
      if (!seller || !seller.isActive) {
        throw new ForbiddenException(
          'Dealer hub is not an active authorized seller',
        );
      }
      workshopId = ''; // resolved from locked referral inside transaction
    }

    const operation = 'SUBMIT_TYRE_PURCHASE';
    const payloadHash = sha256(JSON.stringify(dto));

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

      let referralId: string | null = null;
      if (dto.sourceType === PurchaseSourceType.NON_STOCKING_REFERRAL) {
        const refWhere = dto.referralToken
          ? { tokenHash: sha256(dto.referralToken.trim()) }
          : { shortCode: dto.referralShortCode!.trim().toUpperCase() };

        const refPre = await tx.referral.findUnique({ where: refWhere });
        if (!refPre) {
          throw new NotFoundException('Referral not found');
        }

        const lockedRefs = await tx.$queryRaw<
          Array<{
            id: string;
            workshopId: string;
            status: ReferralStatus;
            expiresAt: Date;
          }>
        >`SELECT id, "workshopId", "status", "expiresAt"
          FROM "Referral" WHERE id = ${refPre.id}::uuid FOR UPDATE`;

        const lockedRef = lockedRefs[0];
        if (
          lockedRef.status !== ReferralStatus.CREATED &&
          lockedRef.status !== ReferralStatus.PRESENTED
        ) {
          throw new ConflictException(
            `Referral cannot be redeemed in status ${lockedRef.status}`,
          );
        }
        if (lockedRef.expiresAt < new Date()) {
          throw new ConflictException('Referral token has expired');
        }

        referralId = lockedRef.id;
        workshopId = lockedRef.workshopId;

        await tx.referral.update({
          where: { id: lockedRef.id },
          data: { status: ReferralStatus.PURCHASE_SUBMITTED },
        });
        await tx.referralEvent.create({
          data: {
            referralId: lockedRef.id,
            eventType: 'PURCHASE_SUBMITTED',
            actorId: actor.id,
          },
        });
      }

      // Check seller-scoped duplicate invoice
      const dupInvoice = await tx.tyrePurchase.findUnique({
        where: {
          sellerId_invoiceNumberNormalized_financialYear: {
            sellerId: seller.id,
            invoiceNumberNormalized: invoiceNormalized,
            financialYear: DEFAULT_FINANCIAL_YEAR,
          },
        },
      });
      if (dupInvoice) {
        throw new ConflictException(
          `Duplicate invoice '${dto.invoiceNumber}' for this seller in ${DEFAULT_FINANCIAL_YEAR}`,
        );
      }

      // Validate products & compute totals server-side
      const productIds = dto.items.map((i) => i.productId);
      const products = await tx.product.findMany({
        where: { id: { in: productIds } },
      });
      const productMap = new Map(products.map((p) => [p.id, p]));

      let totalAmountPaise = 0;
      let totalTyreUnits = 0;
      const lineItemsData = dto.items.map((line) => {
        const prod = productMap.get(line.productId);
        if (!prod || !prod.isActive || !prod.isEligibleForAdvocacy) {
          throw new BadRequestException(
            `Invalid or ineligible product ${line.productId}`,
          );
        }
        const lineTotal = prod.indicativePricePaise * line.quantity;
        totalAmountPaise += lineTotal;
        totalTyreUnits += line.quantity;
        return {
          productId: prod.id,
          quantity: line.quantity,
          unitPricePaise: prod.indicativePricePaise,
          lineTotalPaise: lineTotal,
        };
      });

      const purchase = await tx.tyrePurchase.create({
        data: {
          sourceType: dto.sourceType,
          workshopId,
          sellerId: seller.id,
          referralId,
          invoiceNumberRaw: dto.invoiceNumber.trim(),
          invoiceNumberNormalized: invoiceNormalized,
          financialYear: DEFAULT_FINANCIAL_YEAR,
          invoiceDate: new Date(dto.invoiceDate),
          totalAmountPaise,
          totalTyreUnits,
          status: PurchaseStatus.PENDING_VERIFICATION,
          submittedById: actor.id,
          evidenceRef: dto.evidenceRef?.trim() || null,
          evidenceNotes: dto.evidenceNotes?.trim() || null,
          items: { create: lineItemsData },
        },
        include: {
          items: { include: { product: true } },
          workshop: { select: { id: true, name: true, influenceId: true } },
        },
      });

      if (totalTyreUnits >= 10) {
        await tx.purchaseRiskFlag.create({
          data: {
            purchaseId: purchase.id,
            workshopId,
            flagCode: 'LARGE_QUANTITY',
            severity: RiskFlagSeverity.MEDIUM,
            description: `Unusually large submission (${totalTyreUnits} units) flagged for human review`,
          },
        });
      }

      await tx.auditLog.create({
        data: {
          actorId: actor.id,
          action: 'TYRE_PURCHASE_SUBMITTED',
          entityType: 'TyrePurchase',
          entityId: purchase.id,
          metadata: {
            sourceType: dto.sourceType,
            totalTyreUnits,
            referralId,
          },
        },
      });

      const responseBody = { purchase };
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

  async listPurchases(actor: AuthenticatedActor) {
    const isNational = this.scopeService.hasNationalScope(actor);
    const regionIds = this.scopeService.getScopedIds(actor, ScopeType.REGION);
    const dealerHubIds = this.scopeService.getScopedIds(
      actor,
      ScopeType.DEALER_HUB,
    );

    let where: Prisma.TyrePurchaseWhereInput;
    if (isNational) {
      where = {};
    } else if (regionIds.length > 0) {
      where = { workshop: { regionId: { in: regionIds } } };
    } else if (dealerHubIds.length > 0) {
      where = { seller: { dealerHubId: { in: dealerHubIds } } };
    } else {
      where = { workshop: this.scopeService.buildWorkshopScopeWhere(actor) };
    }

    const purchases = await this.prisma.tyrePurchase.findMany({
      where,
      include: {
        workshop: {
          select: {
            id: true,
            name: true,
            influenceId: true,
            stockingType: true,
          },
        },
        seller: {
          select: {
            id: true,
            sellerType: true,
            dealerHub: { select: { name: true } },
            workshop: { select: { name: true } },
          },
        },
        items: { include: { product: { select: { sku: true, name: true } } } },
        referral: { select: { id: true, shortCode: true, status: true } },
        reversal: true,
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });

    return { data: purchases };
  }

  async getPurchaseById(actor: AuthenticatedActor, id: string) {
    const purchase = await this.prisma.tyrePurchase.findUnique({
      where: { id },
      include: {
        workshop: {
          include: {
            region: { select: { id: true, code: true, name: true } },
          },
        },
        seller: {
          include: {
            dealerHub: { select: { id: true, name: true } },
            workshop: { select: { id: true, name: true } },
          },
        },
        items: { include: { product: true } },
        referral: { select: { id: true, shortCode: true, status: true, expiresAt: true } },
        verifications: { orderBy: { createdAt: 'desc' } },
        reversal: true,
      },
    });
    if (!purchase) throw new NotFoundException('Purchase not found');

    const dealerHubIds = this.scopeService.getScopedIds(
      actor,
      ScopeType.DEALER_HUB,
    );
    const isSellerDealer =
      purchase.seller.dealerHubId &&
      dealerHubIds.includes(purchase.seller.dealerHubId);

    if (!isSellerDealer) {
      await this.scopeService.assertCanAccessWorkshop(actor, purchase.workshop);
    }

    const riskFlags = await this.prisma.purchaseRiskFlag.findMany({
      where: { purchaseId: id },
    });

    return { purchase, riskFlags };
  }

  async verifyPurchaseDecision(
    actor: AuthenticatedActor,
    id: string,
    decision: 'VERIFIED' | 'CORRECTION_REQUIRED' | 'REJECTED',
    dto: PurchaseDecisionDto,
    idempotencyKey?: string,
  ) {
    if (!idempotencyKey?.trim()) {
      throw new BadRequestException(
        'Idempotency-Key header is required for verification decision',
      );
    }
    if (
      (decision === 'REJECTED' || decision === 'CORRECTION_REQUIRED') &&
      !dto.reason?.trim()
    ) {
      throw new BadRequestException(
        'reason is required for REJECTED or CORRECTION_REQUIRED',
      );
    }

    const purchaseMeta = await this.prisma.tyrePurchase.findUnique({
      where: { id },
      include: { workshop: true },
    });
    if (!purchaseMeta) throw new NotFoundException('Purchase not found');

    this.scopeService.assertRegionAccess(actor, purchaseMeta.workshop.regionId);

    // Separation of duties: submitter cannot verify own purchase
    if (purchaseMeta.submittedById === actor.id) {
      throw new ForbiddenException(
        'Separation of duties: purchase submitter cannot independently verify their own submission',
      );
    }

    const operation = `VERIFY_PURCHASE_${decision}`;
    const payloadHash = sha256(JSON.stringify({ id, decision, ...dto }));

    return this.prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<
        Array<{
          id: string;
          status: PurchaseStatus;
          referralId: string | null;
          totalTyreUnits: number;
          sourceType: PurchaseSourceType;
          workshopId: string;
        }>
      >`SELECT id, "status", "referralId", "totalTyreUnits", "sourceType", "workshopId"
        FROM "TyrePurchase" WHERE id = ${id}::uuid FOR UPDATE`;

      const locked = rows[0];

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
        locked.status !== PurchaseStatus.PENDING_VERIFICATION &&
        locked.status !== PurchaseStatus.CORRECTION_REQUIRED
      ) {
        throw new ConflictException(
          `Cannot decide purchase in status ${locked.status}`,
        );
      }

      const updatedPurchase = await tx.tyrePurchase.update({
        where: { id },
        data: { status: decision },
      });

      await tx.purchaseVerification.create({
        data: {
          purchaseId: id,
          reviewerId: actor.id,
          decision,
          reason: dto.reason?.trim() || null,
          notes: dto.notes?.trim() || null,
        },
      });

      if (locked.referralId) {
        await tx.referral.update({
          where: { id: locked.referralId },
          data: { status: decision as unknown as ReferralStatus },
        });
        await tx.referralEvent.create({
          data: {
            referralId: locked.referralId,
            eventType: decision,
            actorId: actor.id,
          },
        });
      }

      if (decision === 'VERIFIED') {
        await tx.advocacyEvent.create({
          data: {
            workshopId: locked.workshopId,
            sourceType: locked.sourceType,
            eventType: AdvocacyEventType.PURCHASE_VERIFIED,
            purchaseId: id,
            referralId: locked.referralId,
            unitsDelta: locked.totalTyreUnits,
            actorId: actor.id,
            notes: `Verified ${locked.totalTyreUnits} eligible tyre unit(s)`,
          },
        });

        await tx.outboxEvent.create({
          data: {
            eventType: 'TyrePurchaseVerified',
            aggregateId: id,
            payload: {
              purchaseId: id,
              workshopId: locked.workshopId,
              units: locked.totalTyreUnits,
            },
          },
        });
      }

      await tx.auditLog.create({
        data: {
          actorId: actor.id,
          action: `TYRE_PURCHASE_${decision}`,
          entityType: 'TyrePurchase',
          entityId: id,
          metadata: {
            decision,
            units: locked.totalTyreUnits,
            reason: dto.reason || null,
          },
        },
      });

      const responseBody = { purchase: updatedPurchase };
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

  async reversePurchase(
    actor: AuthenticatedActor,
    id: string,
    dto: ReversePurchaseDto,
    idempotencyKey?: string,
  ) {
    if (!idempotencyKey?.trim()) {
      throw new BadRequestException(
        'Idempotency-Key header is required for purchase reversal',
      );
    }

    const purchaseMeta = await this.prisma.tyrePurchase.findUnique({
      where: { id },
      include: { workshop: true },
    });
    if (!purchaseMeta) throw new NotFoundException('Purchase not found');
    this.scopeService.assertRegionAccess(actor, purchaseMeta.workshop.regionId);

    const operation = 'REVERSE_TYRE_PURCHASE';
    const payloadHash = sha256(JSON.stringify({ id, reason: dto.reason.trim() }));

    return this.prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<
        Array<{
          id: string;
          status: PurchaseStatus;
          referralId: string | null;
          totalTyreUnits: number;
          sourceType: PurchaseSourceType;
          workshopId: string;
        }>
      >`SELECT id, "status", "referralId", "totalTyreUnits", "sourceType", "workshopId"
        FROM "TyrePurchase" WHERE id = ${id}::uuid FOR UPDATE`;

      const locked = rows[0];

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

      if (locked.status !== PurchaseStatus.VERIFIED) {
        throw new ConflictException(
          `Only VERIFIED purchases can be reversed (current: ${locked.status})`,
        );
      }

      const reversal = await tx.purchaseReversal.create({
        data: {
          purchaseId: id,
          reversedById: actor.id,
          reason: dto.reason.trim(),
          unitsReversed: locked.totalTyreUnits,
        },
      });

      const updated = await tx.tyrePurchase.update({
        where: { id },
        data: { status: PurchaseStatus.REVERSED },
      });

      if (locked.referralId) {
        await tx.referral.update({
          where: { id: locked.referralId },
          data: { status: ReferralStatus.REVERSED },
        });
      }

      await tx.advocacyEvent.create({
        data: {
          workshopId: locked.workshopId,
          sourceType: locked.sourceType,
          eventType: AdvocacyEventType.PURCHASE_REVERSED,
          purchaseId: id,
          referralId: locked.referralId,
          unitsDelta: -locked.totalTyreUnits,
          actorId: actor.id,
          notes: `Reversed ${locked.totalTyreUnits} unit(s): ${dto.reason.trim()}`,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: actor.id,
          action: 'TYRE_PURCHASE_REVERSED',
          entityType: 'TyrePurchase',
          entityId: id,
          metadata: { unitsReversed: locked.totalTyreUnits, reason: dto.reason.trim() },
        },
      });

      const responseBody = { purchase: updated, reversal };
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

  async getWorkshopAdvocacy(actor: AuthenticatedActor, workshopId: string) {
    const workshop = await this.prisma.workshop.findUnique({
      where: { id: workshopId },
      include: { authorizedSeller: true },
    });
    if (!workshop) throw new NotFoundException('Workshop not found');
    await this.scopeService.assertCanAccessWorkshop(actor, workshop);

    const [referrals, purchases, events] = await Promise.all([
      this.prisma.referral.findMany({ where: { workshopId } }),
      this.prisma.tyrePurchase.findMany({ where: { workshopId } }),
      this.prisma.advocacyEvent.findMany({
        where: { workshopId },
        orderBy: { createdAt: 'desc' },
        take: 25,
      }),
    ]);

    const now = new Date();
    const activeReferrals = referrals.filter(
      (r) =>
        (r.status === ReferralStatus.CREATED ||
          r.status === ReferralStatus.PRESENTED) &&
        r.expiresAt >= now,
    ).length;

    const expiredOrCancelledReferrals = referrals.filter(
      (r) =>
        r.status === ReferralStatus.CANCELLED ||
        r.status === ReferralStatus.EXPIRED ||
        ((r.status === ReferralStatus.CREATED ||
          r.status === ReferralStatus.PRESENTED) &&
          r.expiresAt < now),
    ).length;

    const netAttributedUnits = events.reduce((s, e) => s + e.unitsDelta, 0);

    return {
      advocacy: {
        workshopId,
        workshopName: workshop.name,
        influenceId: workshop.influenceId,
        stockingType: workshop.stockingType,
        isAuthorizedSeller: Boolean(workshop.authorizedSeller?.isActive),
        totalReferralsGenerated: referrals.length,
        activeReferrals,
        expiredOrCancelledReferrals,
        pendingVerificationPurchases: purchases.filter(
          (p) => p.status === PurchaseStatus.PENDING_VERIFICATION,
        ).length,
        verifiedDealerPurchases: purchases.filter(
          (p) =>
            p.status === PurchaseStatus.VERIFIED &&
            p.sourceType === PurchaseSourceType.NON_STOCKING_REFERRAL,
        ).length,
        verifiedStockingPurchases: purchases.filter(
          (p) =>
            p.status === PurchaseStatus.VERIFIED &&
            p.sourceType === PurchaseSourceType.STOCKING_SELF_SALE,
        ).length,
        reversedPurchases: purchases.filter(
          (p) => p.status === PurchaseStatus.REVERSED,
        ).length,
        netAttributedTyreUnits: netAttributedUnits,
        recentEvents: events,
        separationNotice:
          'Advocacy Record is strictly separate from Growth Record and does not affect tool eligibility or N2V scores. Verified attribution does not establish incremental sales.',
      },
    };
  }

  async getAdvocacyOverview(actor: AuthenticatedActor) {
    const isNational = this.scopeService.hasNationalScope(actor);
    const regionIds = this.scopeService.getScopedIds(actor, ScopeType.REGION);
    const wsFilter = isNational ? {} : { regionId: { in: regionIds } };

    const [referrals, purchases, events] = await Promise.all([
      this.prisma.referral.findMany({ where: { workshop: wsFilter } }),
      this.prisma.tyrePurchase.findMany({ where: { workshop: wsFilter } }),
      this.prisma.advocacyEvent.findMany({ where: { workshop: wsFilter } }),
    ]);

    return {
      overview: {
        uniqueReferralsCreated: referrals.length,
        referralsPresented: referrals.filter(
          (r) => r.status !== ReferralStatus.CREATED,
        ).length,
        referralsWithVerifiedPurchase: referrals.filter(
          (r) => r.status === ReferralStatus.VERIFIED,
        ).length,
        pendingVerificationCount: purchases.filter(
          (p) => p.status === PurchaseStatus.PENDING_VERIFICATION,
        ).length,
        verifiedNonStockingPurchases: purchases.filter(
          (p) =>
            p.status === PurchaseStatus.VERIFIED &&
            p.sourceType === PurchaseSourceType.NON_STOCKING_REFERRAL,
        ).length,
        verifiedStockingSelfSales: purchases.filter(
          (p) =>
            p.status === PurchaseStatus.VERIFIED &&
            p.sourceType === PurchaseSourceType.STOCKING_SELF_SALE,
        ).length,
        reversedTransactionCount: purchases.filter(
          (p) => p.status === PurchaseStatus.REVERSED,
        ).length,
        netAttributedEligibleTyreUnits: events.reduce(
          (s, e) => s + e.unitsDelta,
          0,
        ),
        disclaimer:
          'Operational demo metrics only. Verified attribution ≠ incremental sales.',
      },
    };
  }
}
