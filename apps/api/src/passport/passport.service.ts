import { Injectable, NotFoundException } from '@nestjs/common';
import { AssessmentSource, Role } from '@prisma/client';
import { AuthenticatedActor } from '../common/decorators/current-user.decorator';
import { ScopeService } from '../common/guards/scope.service';
import { PrismaService } from '../prisma/prisma.service';
import { CreateAssessmentDto } from './dto/assessment.dto';

@Injectable()
export class PassportService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly scopeService: ScopeService,
  ) {}

  async listEquipmentCatalog() {
    const items = await this.prisma.equipmentItem.findMany({
      orderBy: [{ category: 'asc' }, { name: 'asc' }],
    });
    return { data: items };
  }

  async getPassport(actor: AuthenticatedActor, workshopId: string) {
    const workshop = await this.prisma.workshop.findUnique({
      where: { id: workshopId },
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
        equipment: {
          include: { equipmentItem: true },
          orderBy: { updatedAt: 'desc' },
        },
        assessments: {
          orderBy: { assessedAt: 'desc' },
          include: {
            assessor: { select: { id: true, displayName: true } },
          },
        },
        benefitAllocations: {
          select: { id: true, status: true },
        },
      },
    });

    if (!workshop) {
      throw new NotFoundException('Workshop not found');
    }

    await this.scopeService.assertCanAccessWorkshop(actor, workshop);

    const isVerified =
      workshop.verificationStatus === 'VERIFIED' &&
      Boolean(workshop.growthPassport);
    const hasAssessment = workshop.assessments.length > 0;
    const hasEquipment = workshop.equipment.length > 0;

    const currentMilestones = [
      {
        key: 'REGISTERED',
        title: 'Workshop Registered',
        completed: true,
        futurePhase: null,
      },
      {
        key: 'VERIFIED',
        title: 'Verified & Influence ID Issued',
        completed: isVerified,
        futurePhase: null,
      },
      {
        key: 'BASELINE_ASSESSED',
        title: 'Needs Assessment Recorded',
        completed: hasAssessment,
        futurePhase: null,
      },
      {
        key: 'EQUIPMENT_LOGGED',
        title: 'Equipment & Requirements Profiled',
        completed: hasEquipment,
        futurePhase: null,
      },
    ];

    const hasAllocation = workshop.benefitAllocations.some(
      (a) => a.status !== 'CANCELLED',
    );
    const hasDelivered = workshop.benefitAllocations.some(
      (a) => a.status === 'DELIVERED',
    );

    const futureMilestones = [
      {
        key: 'N2V_ALLOCATION',
        title: 'Needs-to-Value Tool Allocation',
        completed: hasAllocation,
        futurePhase: hasAllocation ? null : 'Phase 3',
      },
      {
        key: 'EQUIPMENT_DELIVERY',
        title: 'Equipment Handover & Utilization Review',
        completed: hasDelivered,
        futurePhase: hasDelivered ? null : 'Phase 4',
      },
      {
        key: 'SKILL_CREDENTIAL',
        title: 'Competency Recognition Assessment',
        completed: false,
        futurePhase: 'Phase 5+',
      },
    ];

    const completedCount = currentMilestones.filter((m) => m.completed).length;
    const progressPercent = Math.round(
      (completedCount / currentMilestones.length) * 100,
    );

    return {
      passport: {
        workshopId: workshop.id,
        workshopName: workshop.name,
        ownerName: workshop.ownerName,
        category: workshop.category,
        stockingType: workshop.stockingType,
        locationTier: workshop.locationTier,
        verificationStatus: workshop.verificationStatus,
        influenceId: workshop.influenceId,
        preferredLanguage: workshop.preferredLanguage,
        servicesOffered: workshop.servicesOffered,
        workerCount: workshop.workerCount,
        city: workshop.city,
        addressLine: workshop.addressLine,
        region: workshop.region,
        cluster: workshop.cluster,
        dealerHub: workshop.dealerHub,
        growthPassport: workshop.growthPassport,
        members: workshop.members,
        existingEquipment: workshop.equipment.filter((e) => !e.isRequired),
        requiredEquipment: workshop.equipment.filter((e) => e.isRequired),
        assessments: workshop.assessments,
        milestones: [...currentMilestones, ...futureMilestones],
        progressPercent,
        completedMilestones: completedCount,
        totalActiveMilestones: currentMilestones.length,
        certificationDisclaimer:
          'Growth Record only (independent of tyre sales). Participation does not represent official Eurogrip certification.',
      },
    };
  }

  async createAssessment(
    actor: AuthenticatedActor,
    workshopId: string,
    dto: CreateAssessmentDto,
  ) {
    const workshop = await this.prisma.workshop.findUnique({
      where: { id: workshopId },
    });
    if (!workshop) {
      throw new NotFoundException('Workshop not found');
    }

    await this.scopeService.assertCanAccessWorkshop(actor, workshop);

    const isMechanicOnly = actor.roleAssignments.every(
      (ra) => ra.role === Role.MECHANIC,
    );
    const source = isMechanicOnly
      ? AssessmentSource.SELF_REPORTED
      : AssessmentSource.VERIFIED_FIELD;

    const created = await this.prisma.$transaction(async (tx) => {
      const assessment = await tx.workshopAssessment.create({
        data: {
          workshopId,
          assessorId: actor.id,
          assessmentType: dto.assessmentType,
          source,
          activitiesFrequency: dto.activitiesFrequency as unknown as object,
          capabilities: dto.capabilities,
          existingTools: dto.existingTools as unknown as object,
          missingTools: dto.missingTools as unknown as object,
          priorityRequirements: dto.priorityRequirements.trim(),
          expectedBenefit: dto.expectedBenefit.trim(),
          observations: dto.observations?.trim() || null,
        },
        include: {
          assessor: { select: { id: true, displayName: true } },
        },
      });

      const upsertTool = async (
        tool: CreateAssessmentDto['existingTools'][number],
        isRequired: boolean,
      ) => {
        await tx.workshopEquipment.upsert({
          where: {
            workshopId_equipmentItemId_isRequired: {
              workshopId,
              equipmentItemId: tool.equipmentItemId,
              isRequired,
            },
          },
          update: {
            condition: tool.condition,
            quantity: tool.quantity ?? 1,
            notes: tool.notes?.trim() || null,
            source,
          },
          create: {
            workshopId,
            equipmentItemId: tool.equipmentItemId,
            condition: tool.condition,
            quantity: tool.quantity ?? 1,
            isRequired,
            notes: tool.notes?.trim() || null,
            source,
          },
        });
      };

      for (const t of dto.existingTools) {
        await upsertTool(t, false);
      }
      for (const t of dto.missingTools) {
        await upsertTool(t, true);
      }

      await tx.auditLog.create({
        data: {
          actorId: actor.id,
          action: 'WORKSHOP_ASSESSMENT_RECORDED',
          entityType: 'WorkshopAssessment',
          entityId: assessment.id,
          metadata: {
            workshopId,
            assessmentType: dto.assessmentType,
            source,
          },
        },
      });

      return assessment;
    });

    return { assessment: created };
  }

  async listAssessments(actor: AuthenticatedActor, workshopId: string) {
    const workshop = await this.prisma.workshop.findUnique({
      where: { id: workshopId },
    });
    if (!workshop) {
      throw new NotFoundException('Workshop not found');
    }
    await this.scopeService.assertCanAccessWorkshop(actor, workshop);

    const assessments = await this.prisma.workshopAssessment.findMany({
      where: { workshopId },
      orderBy: { assessedAt: 'desc' },
      include: {
        assessor: { select: { id: true, displayName: true } },
      },
    });
    return { data: assessments };
  }

  async getEquipment(actor: AuthenticatedActor, workshopId: string) {
    const workshop = await this.prisma.workshop.findUnique({
      where: { id: workshopId },
    });
    if (!workshop) {
      throw new NotFoundException('Workshop not found');
    }
    await this.scopeService.assertCanAccessWorkshop(actor, workshop);

    const equipment = await this.prisma.workshopEquipment.findMany({
      where: { workshopId },
      include: { equipmentItem: true },
      orderBy: { updatedAt: 'desc' },
    });
    return {
      existing: equipment.filter((e) => !e.isRequired),
      required: equipment.filter((e) => e.isRequired),
    };
  }
}
