import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  PracticalOutcome,
  RecognitionAwardStatus,
  RecognitionTier,
  VerificationStatus,
} from '@prisma/client';
import { createHash, randomBytes } from 'crypto';
import { AuthenticatedActor } from '../common/decorators/current-user.decorator';
import { ScopeService } from '../common/guards/scope.service';
import { PrismaService } from '../prisma/prisma.service';
import { IssueRecognitionDto, RevokeRecognitionDto } from './recognition.dto';

@Injectable()
export class RecognitionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly scopeService: ScopeService,
  ) {}

  async getWorkshopRecognition(actor: AuthenticatedActor, workshopId: string) {
    await this.scopeService.assertWorkshopAccess(actor, workshopId);

    const [workshop, policy, awards, cards] = await Promise.all([
      this.prisma.workshop.findUnique({
        where: { id: workshopId },
        include: {
          growthPassport: true,
          members: {
            include: {
              user: { select: { id: true, displayName: true, username: true } },
            },
          },
        },
      }),
      this.prisma.recognitionPolicyVersion.findFirst({
        where: { isActive: true },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.recognitionAward.findMany({
        where: { workshopId },
        include: { history: { orderBy: { createdAt: 'desc' } } },
        orderBy: { issuedAt: 'desc' },
      }),
      this.prisma.professionalIdentityCard.findMany({
        where: { workshopId, isActive: true },
        orderBy: { issuedAt: 'desc' },
      }),
    ]);

    if (!workshop) throw new NotFoundException('Workshop not found');

    return {
      workshop: {
        id: workshop.id,
        name: workshop.name,
        influenceId: workshop.influenceId,
        verificationStatus: workshop.verificationStatus,
        city: workshop.city,
        hasGrowthPassport: Boolean(workshop.growthPassport),
        members: workshop.members.map((m) => ({
          userId: m.user.id,
          displayName: m.user.displayName,
          isPrimary: m.isPrimary,
        })),
      },
      policy,
      awards,
      cards,
      disclaimer:
        'Proposed Udaan program recognition (non-sales). Not an official government or Eurogrip corporate certification.',
    };
  }

  async issueRecognition(actor: AuthenticatedActor, dto: IssueRecognitionDto) {
    await this.scopeService.assertWorkshopAccess(actor, dto.workshopId);

    const workshop = await this.prisma.workshop.findUnique({
      where: { id: dto.workshopId },
      include: { growthPassport: true },
    });
    if (!workshop) throw new NotFoundException('Workshop not found');

    const policy = await this.prisma.recognitionPolicyVersion.findFirst({
      where: { isActive: true },
      orderBy: { createdAt: 'desc' },
    });
    const policyVersion = policy?.version ?? 'REC-v1.0';
    const validityDays = policy?.validityDays ?? 365;

    if (dto.level === RecognitionTier.PARTNER) {
      if (
        workshop.verificationStatus !== VerificationStatus.VERIFIED ||
        !workshop.growthPassport
      ) {
        throw new BadRequestException(
          'Udaan Partner requires a verified workshop and active Growth Passport',
        );
      }

      const existing = await this.prisma.recognitionAward.findFirst({
        where: {
          workshopId: dto.workshopId,
          userId: null,
          level: RecognitionTier.PARTNER,
          status: RecognitionAwardStatus.ACTIVE,
        },
      });
      if (existing) {
        throw new ConflictException(
          'Workshop already holds an active Udaan Partner designation',
        );
      }

      const award = await this.prisma.recognitionAward.create({
        data: {
          workshopId: dto.workshopId,
          userId: null,
          level: RecognitionTier.PARTNER,
          status: RecognitionAwardStatus.ACTIVE,
          policyVersion,
          issuedById: actor.id,
          history: {
            create: {
              action: 'ISSUED',
              actorId: actor.id,
              notes: 'Verified workshop Partner designation issued',
            },
          },
        },
      });
      await this.ensureIdentityCard(dto.workshopId, null, RecognitionTier.PARTNER);
      return { award };
    }

    // Individual mechanic levels: SKILLED or EXPERT
    if (!dto.userId) {
      throw new BadRequestException(
        'userId is required for individual SKILLED and EXPERT recognition',
      );
    }
    if (actor.id === dto.userId) {
      throw new ForbiddenException(
        'Mechanics cannot self-certify or elevate their own recognition level',
      );
    }

    const member = await this.prisma.workshopMember.findUnique({
      where: {
        workshopId_userId: { workshopId: dto.workshopId, userId: dto.userId },
      },
    });
    if (!member || workshop.verificationStatus !== VerificationStatus.VERIFIED) {
      throw new BadRequestException(
        'Mechanic must be a member of a verified workshop',
      );
    }

    const duplicate = await this.prisma.recognitionAward.findFirst({
      where: {
        workshopId: dto.workshopId,
        userId: dto.userId,
        level: dto.level,
        status: RecognitionAwardStatus.ACTIVE,
      },
    });
    if (duplicate) {
      throw new ConflictException(
        `Mechanic already holds an active ${dto.level} recognition`,
      );
    }

    // Verify required learning modules (non-sales competency check only)
    const requiredModules = await this.prisma.learningModule.findMany({
      where: { isRequiredFor: dto.level, isActive: true },
    });
    const completedProgress = await this.prisma.learningProgress.findMany({
      where: {
        userId: dto.userId,
        isCompleted: true,
        moduleId: { in: requiredModules.map((m) => m.id) },
      },
    });
    if (completedProgress.length < requiredModules.length) {
      throw new BadRequestException(
        `Mechanic must complete all ${requiredModules.length} required learning modules for ${dto.level}`,
      );
    }

    // Verify authorized practical assessment
    const practical = await this.prisma.practicalSkillAssessment.findFirst({
      where: {
        userId: dto.userId,
        workshopId: dto.workshopId,
        targetLevel: dto.level,
        outcome: PracticalOutcome.COMPETENT,
      },
      orderBy: { assessedAt: 'desc' },
    });
    if (!practical) {
      throw new BadRequestException(
        `Authorized COMPETENT practical assessment required for ${dto.level}`,
      );
    }

    if (dto.level === RecognitionTier.EXPERT) {
      const hasSkilled = await this.prisma.recognitionAward.findFirst({
        where: {
          userId: dto.userId,
          workshopId: dto.workshopId,
          level: RecognitionTier.SKILLED,
          status: RecognitionAwardStatus.ACTIVE,
        },
      });
      if (!hasSkilled) {
        throw new BadRequestException(
          'Active Udaan Skilled recognition is required before Udaan Expert',
        );
      }
    }

    const expiresAt = new Date(
      Date.now() + validityDays * 24 * 60 * 60 * 1000,
    );

    const award = await this.prisma.recognitionAward.create({
      data: {
        workshopId: dto.workshopId,
        userId: dto.userId,
        level: dto.level,
        status: RecognitionAwardStatus.ACTIVE,
        policyVersion,
        issuedById: actor.id,
        expiresAt,
        history: {
          create: {
            action: 'ISSUED',
            actorId: actor.id,
            notes: `Issued ${dto.level} after learning + authorized practical assessment (${practical.id})`,
          },
        },
      },
    });

    await this.ensureIdentityCard(dto.workshopId, dto.userId, dto.level, expiresAt);

    await this.prisma.auditLog.create({
      data: {
        actorId: actor.id,
        action: 'RECOGNITION_ISSUED',
        entityType: 'RecognitionAward',
        entityId: award.id,
        metadata: { userId: dto.userId, level: dto.level },
      },
    });

    await this.prisma.notification.upsert({
      where: { dedupeKey: `rec-issued-${award.id}` },
      update: {},
      create: {
        userId: dto.userId,
        eventType: 'RECOGNITION_ISSUED',
        dedupeKey: `rec-issued-${award.id}`,
        title: `Udaan ${dto.level} Recognition Issued`,
        body: `Your ${dto.level} competency recognition is now active on your Growth Passport & Identity Card.`,
        linkPath: '/m/passport',
      },
    });

    return { award };
  }

  async revokeAward(
    actor: AuthenticatedActor,
    awardId: string,
    dto: RevokeRecognitionDto,
  ) {
    const award = await this.prisma.recognitionAward.findUnique({
      where: { id: awardId },
    });
    if (!award) throw new NotFoundException('Recognition award not found');
    await this.scopeService.assertWorkshopAccess(actor, award.workshopId);

    const updated = await this.prisma.recognitionAward.update({
      where: { id: awardId },
      data: {
        status: RecognitionAwardStatus.REVOKED,
        revokedAt: new Date(),
        revokeReason: dto.reason.trim(),
        history: {
          create: {
            action: 'REVOKED',
            actorId: actor.id,
            notes: dto.reason.trim(),
          },
        },
      },
      include: { history: { orderBy: { createdAt: 'desc' } } },
    });

    await this.prisma.auditLog.create({
      data: {
        actorId: actor.id,
        action: 'RECOGNITION_REVOKED',
        entityType: 'RecognitionAward',
        entityId: awardId,
        metadata: { reason: dto.reason.trim() },
      },
    });

    return { award: updated };
  }

  async getPublicIdentity(publicToken: string) {
    const card = await this.prisma.professionalIdentityCard.findUnique({
      where: { publicToken },
      include: {
        workshop: {
          select: {
            name: true,
            influenceId: true,
            verificationStatus: true,
            city: true,
          },
        },
      },
    });
    if (!card || !card.isActive) {
      throw new NotFoundException('Professional identity card not found');
    }

    return {
      workshopDisplayName: card.workshop.name,
      influenceId: card.workshop.influenceId,
      city: card.workshop.city,
      verifiedWorkshop:
        card.workshop.verificationStatus === VerificationStatus.VERIFIED,
      recognitionLevel: card.displayLevel,
      issuedAt: card.issuedAt,
      expiresAt: card.expiresAt,
      disclaimer:
        'Proposed Eurogrip Udaan competition prototype recognition. Does not represent official government or Eurogrip corporate certification.',
    };
  }

  private async ensureIdentityCard(
    workshopId: string,
    userId: string | null,
    level: RecognitionTier,
    expiresAt?: Date,
  ) {
    const existing = await this.prisma.professionalIdentityCard.findFirst({
      where: { workshopId, userId, isActive: true },
    });
    if (existing) {
      return this.prisma.professionalIdentityCard.update({
        where: { id: existing.id },
        data: { displayLevel: level, expiresAt: expiresAt ?? existing.expiresAt },
      });
    }
    const token = createHash('sha256')
      .update(`${workshopId}:${userId ?? 'ws'}:${randomBytes(16).toString('hex')}`)
      .digest('hex')
      .slice(0, 24);
    return this.prisma.professionalIdentityCard.create({
      data: {
        workshopId,
        userId,
        publicToken: token,
        displayLevel: level,
        expiresAt: expiresAt ?? null,
        isActive: true,
      },
    });
  }
}
