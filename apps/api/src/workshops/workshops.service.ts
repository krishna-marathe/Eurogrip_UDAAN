import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  AssessmentSource,
  Prisma,
  Role,
  ScopeType,
  VerificationStatus,
} from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { AuthenticatedActor } from '../common/decorators/current-user.decorator';
import { ScopeService } from '../common/guards/scope.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateWorkshopDto,
  ListWorkshopsQueryDto,
  UpdateWorkshopDto,
  VerifyWorkshopDto,
} from './dto/workshop.dto';

function normalizePhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 10) {
    throw new BadRequestException('contactPhone must contain at least 10 digits');
  }
  return digits.slice(-10);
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
export class WorkshopsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly scopeService: ScopeService,
  ) {}

  async listDealerHubs(actor: AuthenticatedActor) {
    if (this.scopeService.hasNationalScope(actor)) {
      return this.prisma.dealerHub.findMany({ orderBy: { name: 'asc' } });
    }
    const regionIds = this.scopeService.getScopedIds(actor, ScopeType.REGION);
    const clusterIds = this.scopeService.getScopedIds(actor, ScopeType.CLUSTER);
    const dealerHubIds = this.scopeService.getScopedIds(
      actor,
      ScopeType.DEALER_HUB,
    );

    const orClauses: Prisma.DealerHubWhereInput[] = [];
    if (regionIds.length > 0) orClauses.push({ regionId: { in: regionIds } });
    if (clusterIds.length > 0) orClauses.push({ clusterId: { in: clusterIds } });
    if (dealerHubIds.length > 0) orClauses.push({ id: { in: dealerHubIds } });

    if (orClauses.length === 0) {
      return [];
    }

    return this.prisma.dealerHub.findMany({
      where: { OR: orClauses },
      orderBy: { name: 'asc' },
    });
  }

  async createWorkshop(actor: AuthenticatedActor, dto: CreateWorkshopDto) {
    if (!dto.consentAccepted) {
      throw new BadRequestException(
        'Participation consent must be accepted to register a workshop',
      );
    }

    const territory = await this.scopeService.resolveOnboardingTerritory(
      actor,
      dto.dealerHubId,
    );

    const phoneNormalized = normalizePhone(dto.contactPhone);
    const normalizedName = dto.name.trim().toLowerCase();

    // Duplicate detection (flag only, never auto-reject)
    const potentialDuplicates = await this.prisma.workshop.findMany({
      where: {
        OR: [
          { contactPhoneNormalized: phoneNormalized },
          { clusterId: territory.clusterId, normalizedName },
        ],
      },
      select: { id: true, name: true, contactPhoneNormalized: true },
    });

    const reasons: string[] = [];
    if (
      potentialDuplicates.some(
        (w) => w.contactPhoneNormalized === phoneNormalized,
      )
    ) {
      reasons.push('Matching business contact number');
    }
    if (potentialDuplicates.some((w) => w.name.toLowerCase() === normalizedName)) {
      reasons.push('Matching workshop name in cluster');
    }

    if (dto.latitude !== undefined && dto.longitude !== undefined) {
      const clusterWorkshops = await this.prisma.workshop.findMany({
        where: {
          clusterId: territory.clusterId,
          latitude: { not: null },
          longitude: { not: null },
        },
        select: { id: true, latitude: true, longitude: true },
      });
      const nearby = clusterWorkshops.some(
        (w) =>
          w.latitude !== null &&
          w.longitude !== null &&
          haversineKm(dto.latitude!, dto.longitude!, w.latitude, w.longitude) <
            0.5,
      );
      if (nearby) {
        reasons.push('Within 500m of an existing workshop in cluster');
      }
    }

    const duplicateFlag = reasons.length > 0;
    const duplicateReason = duplicateFlag ? reasons.join('; ') : null;

    const mechanicUsername = dto.mechanicUsername?.trim().toLowerCase();
    let passwordHash: string | null = null;
    if (mechanicUsername) {
      if (
        process.env.NODE_ENV === 'production' ||
        process.env.DEMO_AUTH_ENABLED !== 'true'
      ) {
        throw new ForbiddenException(
          'Local-demo mechanic account provisioning is disabled in production',
        );
      }
      const existingUser = await this.prisma.user.findUnique({
        where: { username: mechanicUsername },
      });
      if (existingUser) {
        throw new ConflictException(
          `Username '${mechanicUsername}' already exists; cannot auto-link existing accounts`,
        );
      }
      const demoPassword = process.env.DEMO_SEED_PASSWORD || 'UdaanDemo!2026';
      passwordHash = await bcrypt.hash(demoPassword, 10);
    }

    const created = await this.prisma.$transaction(async (tx) => {
      const workshop = await tx.workshop.create({
        data: {
          name: dto.name.trim(),
          normalizedName,
          ownerName: dto.ownerName.trim(),
          contactPhoneNormalized: phoneNormalized,
          regionId: territory.regionId,
          clusterId: territory.clusterId,
          dealerHubId: territory.dealerHubId,
          category: dto.category,
          stockingType: dto.stockingType,
          locationTier: dto.locationTier,
          verificationStatus: VerificationStatus.PENDING,
          duplicateFlag,
          duplicateReason,
          servicesOffered: dto.servicesOffered,
          workerCount: dto.workerCount,
          preferredLanguage: dto.preferredLanguage,
          city: dto.city.trim(),
          addressLine: dto.addressLine.trim(),
          latitude: dto.latitude,
          longitude: dto.longitude,
          onboardedById: actor.id,
        },
      });

      await tx.consent.create({
        data: {
          workshopId: workshop.id,
          actorId: actor.id,
          consentType: 'PROGRAM_PARTICIPATION',
          accepted: true,
        },
      });

      if (dto.initialEquipment && dto.initialEquipment.length > 0) {
        for (const eq of dto.initialEquipment) {
          await tx.workshopEquipment.create({
            data: {
              workshopId: workshop.id,
              equipmentItemId: eq.equipmentItemId,
              condition: eq.condition,
              quantity: eq.quantity ?? 1,
              isRequired: eq.isRequired ?? false,
              source: AssessmentSource.VERIFIED_FIELD,
            },
          });
        }
      }

      let provisionedUsername: string | null = null;
      if (mechanicUsername && passwordHash) {
        const mechUser = await tx.user.create({
          data: {
            username: mechanicUsername,
            displayName: `${dto.ownerName.trim()} (${dto.name.trim()})`,
            passwordHash,
            language: dto.preferredLanguage,
            isDemoSeed: true,
          },
        });
        await tx.workshopMember.create({
          data: {
            workshopId: workshop.id,
            userId: mechUser.id,
            isPrimary: true,
          },
        });
        await tx.roleAssignment.create({
          data: {
            userId: mechUser.id,
            role: Role.MECHANIC,
            scopeType: ScopeType.WORKSHOP,
            scopeId: workshop.id,
          },
        });
        provisionedUsername = mechUser.username;
      }

      await tx.auditLog.create({
        data: {
          actorId: actor.id,
          action: 'WORKSHOP_REGISTERED',
          entityType: 'Workshop',
          entityId: workshop.id,
          metadata: {
            stockingType: workshop.stockingType,
            category: workshop.category,
            duplicateFlag,
            duplicateReason,
            provisionedUsername,
          },
        },
      });

      await tx.outboxEvent.create({
        data: {
          eventType: 'WorkshopRegistered',
          aggregateId: workshop.id,
          payload: {
            workshopId: workshop.id,
            regionId: workshop.regionId,
            clusterId: workshop.clusterId,
          },
        },
      });

      return { workshop, provisionedUsername };
    });

    return {
      workshop: created.workshop,
      provisionedMechanicUsername: created.provisionedUsername,
    };
  }

  async listWorkshops(
    actor: AuthenticatedActor,
    query: ListWorkshopsQueryDto,
  ) {
    const scopeWhere = this.scopeService.buildWorkshopScopeWhere(actor);
    const filters: Prisma.WorkshopWhereInput[] = [scopeWhere];

    if (query.verificationStatus) {
      filters.push({ verificationStatus: query.verificationStatus });
    }
    if (query.stockingType) {
      filters.push({ stockingType: query.stockingType });
    }
    if (query.category) {
      filters.push({ category: query.category });
    }
    if (query.search?.trim()) {
      const q = query.search.trim();
      filters.push({
        OR: [
          { name: { contains: q, mode: 'insensitive' } },
          { ownerName: { contains: q, mode: 'insensitive' } },
          { influenceId: { contains: q, mode: 'insensitive' } },
          { city: { contains: q, mode: 'insensitive' } },
        ],
      });
    }

    const where: Prisma.WorkshopWhereInput = { AND: filters };
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;

    const [workshops, total] = await Promise.all([
      this.prisma.workshop.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          region: { select: { id: true, code: true, name: true } },
          cluster: { select: { id: true, code: true, name: true } },
          dealerHub: { select: { id: true, code: true, name: true } },
          growthPassport: {
            select: {
              id: true,
              tierLabel: true,
              participationStatus: true,
              issuedAt: true,
            },
          },
        },
      }),
      this.prisma.workshop.count({ where }),
    ]);

    return {
      data: workshops,
      meta: { page, pageSize, total },
    };
  }

  async getWorkshopById(actor: AuthenticatedActor, id: string) {
    const workshop = await this.prisma.workshop.findUnique({
      where: { id },
      include: {
        region: { select: { id: true, code: true, name: true } },
        cluster: { select: { id: true, code: true, name: true } },
        dealerHub: { select: { id: true, code: true, name: true, city: true } },
        growthPassport: true,
        members: {
          include: {
            user: {
              select: { id: true, username: true, displayName: true },
            },
          },
        },
        verifications: {
          orderBy: { createdAt: 'desc' },
          include: {
            actor: { select: { id: true, username: true, displayName: true } },
          },
        },
        assessments: {
          orderBy: { assessedAt: 'desc' },
          take: 5,
          include: {
            assessor: { select: { id: true, displayName: true } },
          },
        },
        equipment: {
          include: { equipmentItem: true },
        },
      },
    });

    if (!workshop) {
      throw new NotFoundException('Workshop not found');
    }

    await this.scopeService.assertCanAccessWorkshop(actor, workshop);
    return { workshop };
  }

  async updateWorkshop(
    actor: AuthenticatedActor,
    id: string,
    dto: UpdateWorkshopDto,
  ) {
    const existing = await this.prisma.workshop.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Workshop not found');
    }
    await this.scopeService.assertCanAccessWorkshop(actor, existing);

    const updated = await this.prisma.$transaction(async (tx) => {
      const nextStatus =
        existing.verificationStatus === VerificationStatus.CORRECTION_REQUIRED
          ? VerificationStatus.PENDING
          : existing.verificationStatus;

      const workshop = await tx.workshop.update({
        where: { id },
        data: {
          ...(dto.name ? { name: dto.name.trim(), normalizedName: dto.name.trim().toLowerCase() } : {}),
          ...(dto.ownerName ? { ownerName: dto.ownerName.trim() } : {}),
          ...(dto.servicesOffered ? { servicesOffered: dto.servicesOffered } : {}),
          ...(dto.workerCount ? { workerCount: dto.workerCount } : {}),
          ...(dto.preferredLanguage ? { preferredLanguage: dto.preferredLanguage } : {}),
          ...(dto.addressLine ? { addressLine: dto.addressLine.trim() } : {}),
          verificationStatus: nextStatus,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: actor.id,
          action: 'WORKSHOP_UPDATED',
          entityType: 'Workshop',
          entityId: id,
          metadata: { updatedFields: Object.keys(dto) },
        },
      });

      return workshop;
    });

    return { workshop: updated };
  }

  async verifyWorkshop(
    actor: AuthenticatedActor,
    id: string,
    dto: VerifyWorkshopDto,
  ) {
    if (
      dto.decision !== VerificationStatus.VERIFIED &&
      dto.decision !== VerificationStatus.REJECTED &&
      dto.decision !== VerificationStatus.CORRECTION_REQUIRED
    ) {
      throw new BadRequestException('Invalid verification decision');
    }

    if (
      (dto.decision === VerificationStatus.REJECTED ||
        dto.decision === VerificationStatus.CORRECTION_REQUIRED) &&
      !dto.reason?.trim()
    ) {
      throw new BadRequestException(
        'A reason is required for REJECTED or CORRECTION_REQUIRED decisions',
      );
    }

    const workshopPre = await this.prisma.workshop.findUnique({
      where: { id },
      include: { region: true, cluster: true },
    });
    if (!workshopPre) {
      throw new NotFoundException('Workshop not found');
    }

    await this.scopeService.assertCanAccessWorkshop(actor, workshopPre);

    // Ensure mechanic cannot self-verify
    const isMechanicOnly = actor.roleAssignments.every(
      (ra) => ra.role === Role.MECHANIC,
    );
    if (isMechanicOnly) {
      throw new ForbiddenException('Mechanics cannot self-verify workshops');
    }

    const result = await this.prisma.$transaction(async (tx) => {
      // Lock the workshop row to prevent concurrent duplicate passport/ID creation
      const lockedRows = await tx.$queryRaw<
        Array<{
          id: string;
          verificationStatus: VerificationStatus;
          influenceId: string | null;
        }>
      >`SELECT id, "verificationStatus", "influenceId" FROM "Workshop" WHERE id = ${id}::uuid FOR UPDATE`;

      const locked = lockedRows[0];
      if (!locked) {
        throw new NotFoundException('Workshop not found');
      }

      // Idempotent repeat verification
      if (
        locked.verificationStatus === VerificationStatus.VERIFIED &&
        dto.decision === VerificationStatus.VERIFIED
      ) {
        const existing = await tx.workshop.findUniqueOrThrow({
          where: { id },
          include: { growthPassport: true },
        });
        return { workshop: existing, idempotentReplay: true };
      }

      if (
        locked.verificationStatus === VerificationStatus.REJECTED &&
        dto.decision === VerificationStatus.VERIFIED
      ) {
        throw new ConflictException(
          'Rejected workshop cannot be directly verified without correction',
        );
      }

      let influenceId = locked.influenceId;
      if (dto.decision === VerificationStatus.VERIFIED && !influenceId) {
        const verifiedCount = await tx.workshop.count({
          where: { regionId: workshopPre.regionId, influenceId: { not: null } },
        });
        const clusterShort = workshopPre.cluster.code
          .split('-')
          .pop()
          ?.slice(0, 4)
          .toUpperCase() || 'HUB';
        const seq = String(verifiedCount + 1).padStart(4, '0');
        influenceId = `UDN-${workshopPre.region.code}-${clusterShort}-${seq}`;
      }

      await tx.workshop.update({
        where: { id },
        data: {
          verificationStatus: dto.decision,
          ...(influenceId ? { influenceId } : {}),
        },
      });

      await tx.workshopVerification.create({
        data: {
          workshopId: id,
          actorId: actor.id,
          decision: dto.decision,
          reason: dto.reason?.trim() || null,
          notes: dto.notes?.trim() || null,
        },
      });

      if (dto.decision === VerificationStatus.VERIFIED) {
        await tx.growthPassport.upsert({
          where: { workshopId: id },
          update: {},
          create: {
            workshopId: id,
            tierLabel: 'Partner',
            participationStatus: 'ACTIVE_PARTNER',
          },
        });
      }

      await tx.auditLog.create({
        data: {
          actorId: actor.id,
          action: `WORKSHOP_${dto.decision}`,
          entityType: 'Workshop',
          entityId: id,
          metadata: {
            decision: dto.decision,
            influenceId,
            reason: dto.reason || null,
          },
        },
      });

      await tx.outboxEvent.create({
        data: {
          eventType: `Workshop${dto.decision}`,
          aggregateId: id,
          payload: { workshopId: id, influenceId, decision: dto.decision },
        },
      });

      const full = await tx.workshop.findUniqueOrThrow({
        where: { id },
        include: { growthPassport: true },
      });
      return { workshop: full, idempotentReplay: false };
    });

    return result;
  }
}
