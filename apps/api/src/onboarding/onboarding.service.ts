import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  AuthTokenType,
  LocationTier,
  OnboardingApplicationStatus,
  OnboardingTrack,
  Role,
  ScopeType,
  VerificationStatus,
} from '@prisma/client';
import * as crypto from 'crypto';
import { EmailDeliveryService } from '../auth/email-delivery.service';
import { hashPassword } from '../auth/password.util';
import { AuthenticatedActor } from '../common/decorators/current-user.decorator';
import { ScopeService } from '../common/guards/scope.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateInvitationDto,
  ProvisionStaffRoleDto,
  ReviewOnboardingDto,
  SubmitDealerOnboardingDto,
  SubmitMechanicOnboardingDto,
} from './dto/onboarding.dto';

function normalizePhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 10) {
    throw new BadRequestException('contactPhone must contain at least 10 digits');
  }
  return digits.slice(-10);
}

@Injectable()
export class OnboardingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly scopeService: ScopeService,
    private readonly emailDelivery: EmailDeliveryService,
  ) {}

  async listRegionsAndClusters() {
    const regions = await this.prisma.region.findMany({
      orderBy: { name: 'asc' },
      select: {
        id: true,
        code: true,
        name: true,
        clusters: {
          orderBy: { name: 'asc' },
          select: { id: true, code: true, name: true },
        },
      },
    });
    return { regions };
  }

  async getMyApplications(userId: string) {
    const applications = await this.prisma.onboardingApplication.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
    return { applications };
  }

  private async resolveRegionAndCluster(regionId: string, clusterId?: string) {
    const region = await this.prisma.region.findUnique({
      where: { id: regionId },
      include: { clusters: { orderBy: { code: 'asc' } } },
    });
    if (!region) {
      throw new BadRequestException('Selected region does not exist.');
    }
    const cluster = clusterId
      ? region.clusters.find((c) => c.id === clusterId)
      : region.clusters[0];
    if (!cluster) {
      throw new BadRequestException(
        'Selected cluster does not belong to the chosen region.',
      );
    }
    return { region, cluster };
  }

  async submitMechanicApplication(
    actor: AuthenticatedActor,
    dto: SubmitMechanicOnboardingDto,
  ) {
    const existingMember = await this.prisma.workshopMember.findFirst({
      where: { userId: actor.id },
      select: { id: true },
    });
    if (existingMember) {
      throw new ConflictException(
        'This account is already linked to a verified workshop.',
      );
    }

    const existingApps = await this.prisma.onboardingApplication.findMany({
      where: { userId: actor.id },
      orderBy: { createdAt: 'desc' },
    });
    if (
      existingApps.some(
        (a) =>
          a.status === OnboardingApplicationStatus.PENDING_REVIEW ||
          a.status === OnboardingApplicationStatus.APPROVED,
      )
    ) {
      throw new ConflictException(
        'An active or approved onboarding application already exists.',
      );
    }

    const { region, cluster } = await this.resolveRegionAndCluster(
      dto.regionId,
      dto.clusterId,
    );
    const phoneNormalized = normalizePhone(dto.contactPhone);

    const correctionApp = existingApps.find(
      (a) =>
        a.track === OnboardingTrack.MECHANIC_WORKSHOP &&
        a.status === OnboardingApplicationStatus.CORRECTION_REQUIRED,
    );

    const application = await this.prisma.$transaction(async (tx) => {
      const data = {
        userId: actor.id,
        track: OnboardingTrack.MECHANIC_WORKSHOP,
        status: OnboardingApplicationStatus.PENDING_REVIEW,
        regionId: region.id,
        clusterId: cluster.id,
        businessName: dto.businessName.trim(),
        ownerName: dto.ownerName.trim(),
        contactPhoneNormalized: phoneNormalized,
        workshopCategory: dto.workshopCategory,
        stockingType: dto.stockingType,
        locationTier: dto.locationTier ?? LocationTier.URBAN,
        city: dto.city.trim(),
        addressLine: dto.addressLine.trim(),
      };

      const saved = correctionApp
        ? await tx.onboardingApplication.update({
            where: { id: correctionApp.id },
            data,
          })
        : await tx.onboardingApplication.create({ data });

      await tx.auditLog.create({
        data: {
          actorId: actor.id,
          action: 'ONBOARDING_MECHANIC_SUBMITTED',
          entityType: 'OnboardingApplication',
          entityId: saved.id,
          metadata: { regionCode: region.code, clusterCode: cluster.code },
        },
      });

      return saved;
    });

    return { application };
  }

  async submitDealerApplication(
    actor: AuthenticatedActor,
    dto: SubmitDealerOnboardingDto,
  ) {
    const existingApps = await this.prisma.onboardingApplication.findMany({
      where: { userId: actor.id },
      orderBy: { createdAt: 'desc' },
    });
    if (
      existingApps.some(
        (a) =>
          a.status === OnboardingApplicationStatus.PENDING_REVIEW ||
          a.status === OnboardingApplicationStatus.APPROVED,
      )
    ) {
      throw new ConflictException(
        'An active or approved onboarding application already exists.',
      );
    }

    const { region, cluster } = await this.resolveRegionAndCluster(
      dto.regionId,
      dto.clusterId,
    );
    const phoneNormalized = normalizePhone(dto.contactPhone);

    const correctionApp = existingApps.find(
      (a) =>
        a.track === OnboardingTrack.DEALER_PARTNERSHIP &&
        a.status === OnboardingApplicationStatus.CORRECTION_REQUIRED,
    );

    const application = await this.prisma.$transaction(async (tx) => {
      const data = {
        userId: actor.id,
        track: OnboardingTrack.DEALER_PARTNERSHIP,
        status: OnboardingApplicationStatus.PENDING_REVIEW,
        regionId: region.id,
        clusterId: cluster.id,
        businessName: dto.businessName.trim(),
        ownerName: dto.ownerName.trim(),
        contactPhoneNormalized: phoneNormalized,
        city: dto.city.trim(),
        addressLine: dto.addressLine.trim(),
        notes: dto.notes?.trim() || null,
      };

      const saved = correctionApp
        ? await tx.onboardingApplication.update({
            where: { id: correctionApp.id },
            data,
          })
        : await tx.onboardingApplication.create({ data });

      await tx.auditLog.create({
        data: {
          actorId: actor.id,
          action: 'ONBOARDING_DEALER_SUBMITTED',
          entityType: 'OnboardingApplication',
          entityId: saved.id,
          metadata: { regionCode: region.code, clusterCode: cluster.code },
        },
      });

      return saved;
    });

    return { application };
  }

  async listApplications(actor: AuthenticatedActor) {
    let where: { regionId?: { in: string[] }; track?: OnboardingTrack } = {};
    if (!this.scopeService.hasNationalScope(actor)) {
      const regionIds = this.scopeService.getScopedIds(actor, ScopeType.REGION);
      const clusterIds = this.scopeService.getScopedIds(
        actor,
        ScopeType.CLUSTER,
      );
      if (regionIds.length > 0) {
        where = { regionId: { in: regionIds } };
      } else if (clusterIds.length > 0) {
        const clusters = await this.prisma.cluster.findMany({
          where: { id: { in: clusterIds } },
          select: { regionId: true },
        });
        where = {
          regionId: { in: clusters.map((c) => c.regionId) },
          track: OnboardingTrack.MECHANIC_WORKSHOP,
        };
      } else {
        return { applications: [] };
      }
    }

    const applications = await this.prisma.onboardingApplication.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        user: {
          select: {
            id: true,
            displayName: true,
            emailNormalized: true,
            isTestAccount: true,
          },
        },
      },
    });
    return { applications };
  }

  async reviewApplication(
    actor: AuthenticatedActor,
    applicationId: string,
    dto: ReviewOnboardingDto,
  ) {
    const app = await this.prisma.onboardingApplication.findUnique({
      where: { id: applicationId },
    });
    if (!app) {
      throw new NotFoundException('Onboarding application not found.');
    }

    if (app.userId === actor.id) {
      throw new ForbiddenException(
        'Self-approval of onboarding applications is prohibited.',
      );
    }

    // Check role + territory authority
    const isNational = this.scopeService.hasNationalScope(actor);
    const isRegionalAdmin = actor.roleAssignments.some(
      (ra) =>
        ra.role === Role.REGIONAL_ADMIN &&
        ra.scopeType === ScopeType.REGION &&
        ra.scopeId === app.regionId,
    );
    const isFieldRepInCluster =
      app.clusterId &&
      actor.roleAssignments.some(
        (ra) =>
          ra.role === Role.FIELD_REP &&
          ra.scopeType === ScopeType.CLUSTER &&
          ra.scopeId === app.clusterId,
      );

    if (app.track === OnboardingTrack.DEALER_PARTNERSHIP) {
      if (!isNational && !isRegionalAdmin) {
        throw new ForbiddenException(
          'Only authorized Regional or National Admins in this territory can review dealer applications.',
        );
      }
    } else if (!isNational && !isRegionalAdmin && !isFieldRepInCluster) {
      throw new ForbiddenException(
        'Insufficient territory authority for this mechanic application.',
      );
    }

    if (app.status !== OnboardingApplicationStatus.PENDING_REVIEW) {
      throw new ConflictException(
        `Application in status '${app.status}' cannot be reviewed.`,
      );
    }

    if (dto.decision !== 'APPROVE') {
      const nextStatus =
        dto.decision === 'REJECT'
          ? OnboardingApplicationStatus.REJECTED
          : OnboardingApplicationStatus.CORRECTION_REQUIRED;
      const updated = await this.prisma.$transaction(async (tx) => {
        const res = await tx.onboardingApplication.update({
          where: { id: app.id },
          data: {
            status: nextStatus,
            reviewNotes: dto.reviewNotes?.trim() || null,
            reviewedById: actor.id,
            reviewedAt: new Date(),
          },
        });
        await tx.auditLog.create({
          data: {
            actorId: actor.id,
            action: `ONBOARDING_${dto.decision}`,
            entityType: 'OnboardingApplication',
            entityId: app.id,
            metadata: { track: app.track, notes: dto.reviewNotes || null },
          },
        });
        return res;
      });
      return { application: updated };
    }

    // APPROVE transition
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRawUnsafe(
        `SELECT id FROM "Region" WHERE id = $1::uuid FOR UPDATE`,
        app.regionId,
      );

      const region = await tx.region.findUniqueOrThrow({
        where: { id: app.regionId },
      });
      const cluster = app.clusterId
        ? await tx.cluster.findUniqueOrThrow({ where: { id: app.clusterId } })
        : await tx.cluster.findFirstOrThrow({
            where: { regionId: region.id },
            orderBy: { code: 'asc' },
          });

      if (app.track === OnboardingTrack.MECHANIC_WORKSHOP) {
        const alreadyMember = await tx.workshopMember.findFirst({
          where: { userId: app.userId },
          select: { id: true },
        });
        if (alreadyMember) {
          throw new ConflictException(
            'Applicant is already linked to a workshop and Growth Passport.',
          );
        }

        const verifiedCount = await tx.workshop.count({
          where: { regionId: region.id, influenceId: { not: null } },
        });
        const clusterShort =
          cluster.code.split('-').pop()?.slice(0, 4).toUpperCase() || 'HUB';
        const seq = String(verifiedCount + 1).padStart(4, '0');
        const influenceId = `UDN-${region.code}-${clusterShort}-${seq}`;

        const workshop = await tx.workshop.create({
          data: {
            influenceId,
            name: app.businessName,
            normalizedName: app.businessName.toLowerCase(),
            ownerName: app.ownerName,
            contactPhoneNormalized: app.contactPhoneNormalized,
            regionId: region.id,
            clusterId: cluster.id,
            category: app.workshopCategory ?? 'INDEPENDENT_TWO_WHEELER_MECHANIC',
            stockingType: app.stockingType ?? 'NON_STOCKING',
            locationTier: app.locationTier ?? LocationTier.URBAN,
            verificationStatus: VerificationStatus.VERIFIED,
            city: app.city ?? 'Unknown',
            addressLine: app.addressLine ?? 'Registered Address',
            onboardedById: actor.id,
            isDemoSeed: false,
          },
        });

        await tx.workshopMember.create({
          data: { workshopId: workshop.id, userId: app.userId, isPrimary: true },
        });

        await tx.growthPassport.create({
          data: {
            workshopId: workshop.id,
            tierLabel: 'Partner',
            participationStatus: 'ACTIVE_PARTNER',
          },
        });

        await tx.workshopVerification.create({
          data: {
            workshopId: workshop.id,
            actorId: actor.id,
            decision: VerificationStatus.VERIFIED,
            notes: dto.reviewNotes?.trim() || 'Approved via onboarding review',
          },
        });

        await tx.consent.create({
          data: {
            workshopId: workshop.id,
            actorId: app.userId,
            consentType: 'PROGRAM_PARTICIPATION',
            accepted: true,
          },
        });

        await tx.roleAssignment.create({
          data: {
            userId: app.userId,
            role: Role.MECHANIC,
            scopeType: ScopeType.WORKSHOP,
            scopeId: workshop.id,
          },
        });

        const updated = await tx.onboardingApplication.update({
          where: { id: app.id },
          data: {
            status: OnboardingApplicationStatus.APPROVED,
            reviewNotes: dto.reviewNotes?.trim() || null,
            reviewedById: actor.id,
            reviewedAt: new Date(),
            workshopId: workshop.id,
          },
        });

        await tx.auditLog.create({
          data: {
            actorId: actor.id,
            action: 'ONBOARDING_MECHANIC_APPROVED',
            entityType: 'OnboardingApplication',
            entityId: app.id,
            metadata: { workshopId: workshop.id, influenceId },
          },
        });

        return { application: updated, workshop };
      }

      // DEALER_PARTNERSHIP approval
      const hubCount = await tx.dealerHub.count({
        where: { regionId: region.id },
      });
      const hubCode = `HUB-${cluster.code.split('-').pop() || region.code}-${String(
        hubCount + 1,
      ).padStart(2, '0')}`;

      const dealerHub = await tx.dealerHub.create({
        data: {
          code: hubCode,
          name: app.businessName,
          regionId: region.id,
          clusterId: cluster.id,
          city: app.city || 'Unknown',
          isDemoSeed: false,
        },
      });

      await tx.roleAssignment.create({
        data: {
          userId: app.userId,
          role: Role.DEALER,
          scopeType: ScopeType.DEALER_HUB,
          scopeId: dealerHub.id,
        },
      });

      const updated = await tx.onboardingApplication.update({
        where: { id: app.id },
        data: {
          status: OnboardingApplicationStatus.APPROVED,
          reviewNotes: dto.reviewNotes?.trim() || null,
          reviewedById: actor.id,
          reviewedAt: new Date(),
          dealerHubId: dealerHub.id,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: actor.id,
          action: 'ONBOARDING_DEALER_APPROVED',
          entityType: 'OnboardingApplication',
          entityId: app.id,
          metadata: { dealerHubId: dealerHub.id, hubCode },
        },
      });

      return { application: updated, dealerHub };
    });
  }

  async provisionStaffRole(
    actor: AuthenticatedActor,
    dto: ProvisionStaffRoleDto,
  ) {
    if (!this.scopeService.hasNationalScope(actor)) {
      throw new ForbiddenException(
        'Only National Admin can provision staff or regional admin roles.',
      );
    }

    const targetUser = await this.prisma.user.findUnique({
      where: { emailNormalized: dto.email.trim().toLowerCase() },
      select: { id: true, isActive: true, closedAt: true },
    });
    if (!targetUser || !targetUser.isActive || targetUser.closedAt) {
      throw new NotFoundException('Target active user account not found.');
    }

    const scopeType =
      dto.role === Role.FIELD_REP ? ScopeType.CLUSTER : ScopeType.REGION;

    if (scopeType === ScopeType.CLUSTER) {
      const c = await this.prisma.cluster.findUnique({
        where: { id: dto.territoryId },
      });
      if (!c) throw new BadRequestException('Cluster not found.');
    } else {
      const r = await this.prisma.region.findUnique({
        where: { id: dto.territoryId },
      });
      if (!r) throw new BadRequestException('Region not found.');
    }

    const assignment = await this.prisma.$transaction(async (tx) => {
      const ra = await tx.roleAssignment.upsert({
        where: {
          userId_role_scopeType_scopeId: {
            userId: targetUser.id,
            role: dto.role,
            scopeType,
            scopeId: dto.territoryId,
          },
        },
        update: {},
        create: {
          userId: targetUser.id,
          role: dto.role,
          scopeType,
          scopeId: dto.territoryId,
        },
      });
      await tx.auditLog.create({
        data: {
          actorId: actor.id,
          action: 'ADMIN_STAFF_ROLE_PROVISIONED',
          entityType: 'RoleAssignment',
          entityId: ra.id,
          metadata: { role: dto.role, scopeType, scopeId: dto.territoryId },
        },
      });
      return ra;
    });

    return { roleAssignment: assignment };
  }

  async createInvitation(
    actor: AuthenticatedActor,
    dto: CreateInvitationDto,
  ) {
    const isNational = this.scopeService.hasNationalScope(actor);
    const actorRegionIds = this.scopeService.getScopedIds(
      actor,
      ScopeType.REGION,
      [Role.REGIONAL_ADMIN],
    );

    if (dto.role === Role.REGIONAL_ADMIN && !isNational) {
      throw new ForbiddenException(
        'Only National Admin can invite Regional Administrators.',
      );
    }
    if (!isNational && actorRegionIds.length === 0) {
      throw new ForbiddenException(
        'Only National or Regional Admins can send invitations.',
      );
    }

    let scopeType: ScopeType;
    let territoryRegionId: string;
    if (dto.role === Role.FIELD_REP) {
      const cluster = await this.prisma.cluster.findUnique({
        where: { id: dto.territoryId },
      });
      if (!cluster) throw new BadRequestException('Cluster not found.');
      scopeType = ScopeType.CLUSTER;
      territoryRegionId = cluster.regionId;
    } else if (dto.role === Role.DEALER) {
      const hub = await this.prisma.dealerHub.findUnique({
        where: { id: dto.territoryId },
      });
      if (!hub) throw new BadRequestException('Dealer hub not found.');
      scopeType = ScopeType.DEALER_HUB;
      territoryRegionId = hub.regionId;
    } else if (dto.role === Role.MECHANIC) {
      const ws = await this.prisma.workshop.findUnique({
        where: { id: dto.territoryId },
      });
      if (!ws) throw new BadRequestException('Workshop not found.');
      scopeType = ScopeType.WORKSHOP;
      territoryRegionId = ws.regionId;
    } else {
      const region = await this.prisma.region.findUnique({
        where: { id: dto.territoryId },
      });
      if (!region) throw new BadRequestException('Region not found.');
      scopeType = ScopeType.REGION;
      territoryRegionId = region.id;
    }

    if (!isNational && !actorRegionIds.includes(territoryRegionId)) {
      throw new ForbiddenException(
        'Cannot invite users outside your assigned region.',
      );
    }

    const emailNormalized = dto.email.trim().toLowerCase();
    const existing = await this.prisma.user.findUnique({
      where: { emailNormalized },
      select: { id: true },
    });
    if (existing) {
      throw new ConflictException('An account with this email already exists.');
    }

    const placeholderHash = await hashPassword(
      crypto.randomBytes(32).toString('hex'),
    );
    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto
      .createHash('sha256')
      .update(rawToken)
      .digest('hex');
    const internalUsername = `inv_${crypto.randomBytes(6).toString('hex')}`;
    const lang = dto.language ?? 'en';

    const invitation = await this.prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          username: internalUsername,
          displayName: dto.displayName.trim(),
          emailNormalized,
          passwordHash: placeholderHash,
          language: lang,
          isActive: false,
          isDemoSeed: false,
          isTestAccount:
            process.env.NODE_ENV !== 'production' ||
            process.env.HOSTED_TEST_REGISTRATION === 'true',
        },
      });

      await tx.notificationPreference.create({ data: { userId: user.id } });

      const inv = await tx.accountInvitation.create({
        data: {
          userId: user.id,
          invitedById: actor.id,
          role: dto.role,
          scopeType,
          scopeId: dto.territoryId,
        },
      });

      await tx.authToken.create({
        data: {
          userId: user.id,
          type: AuthTokenType.ACCOUNT_INVITATION,
          tokenHash,
          expiresAt: new Date(Date.now() + 72 * 60 * 60 * 1000),
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: actor.id,
          action: 'ADMIN_INVITATION_CREATED',
          entityType: 'AccountInvitation',
          entityId: inv.id,
          metadata: { role: dto.role, scopeType, scopeId: dto.territoryId },
        },
      });

      return inv;
    });

    const delivery = await this.emailDelivery.sendInvitationEmail(
      emailNormalized,
      rawToken,
      lang,
    );

    return {
      invitation,
      emailDeliveryConfigured: delivery.configured,
      emailDelivered: delivery.delivered,
    };
  }
}
