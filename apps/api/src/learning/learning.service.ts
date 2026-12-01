import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PracticalOutcome, RecognitionTier, Role } from '@prisma/client';
import { AuthenticatedActor } from '../common/decorators/current-user.decorator';
import { ScopeService } from '../common/guards/scope.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  RecordPracticalAssessmentDto,
  SubmitQuizDto,
  UpdateLearningProgressDto,
} from './learning.dto';

@Injectable()
export class LearningService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly scopeService: ScopeService,
  ) {}

  async listModules(actor: AuthenticatedActor, workshopId?: string) {
    const modules = await this.prisma.learningModule.findMany({
      where: { isActive: true },
      include: {
        versions: { orderBy: { version: 'desc' }, take: 1 },
        lessons: { orderBy: { sortOrder: 'asc' } },
        questions: {
          orderBy: { sortOrder: 'asc' },
          select: {
            id: true,
            sortOrder: true,
            prompt: true,
            promptHi: true,
            promptMr: true,
            options: true,
            optionsHi: true,
            optionsMr: true,
            // Never expose correctIndex or explanation to client before grading
          },
        },
      },
      orderBy: [{ difficulty: 'asc' }, { code: 'asc' }],
    });

    const [progress, attempts] = await Promise.all([
      this.prisma.learningProgress.findMany({
        where: {
          userId: actor.id,
          ...(workshopId ? { workshopId } : {}),
        },
      }),
      this.prisma.assessmentAttempt.findMany({
        where: {
          userId: actor.id,
          ...(workshopId ? { workshopId } : {}),
        },
        orderBy: { submittedAt: 'desc' },
        take: 30,
      }),
    ]);

    return { modules, progress, attempts };
  }

  async updateProgress(
    actor: AuthenticatedActor,
    moduleId: string,
    dto: UpdateLearningProgressDto,
  ) {
    await this.scopeService.assertWorkshopAccess(actor, dto.workshopId);

    const mod = await this.prisma.learningModule.findUnique({
      where: { id: moduleId },
      include: { lessons: true },
    });
    if (!mod) throw new NotFoundException('Learning module not found');

    const totalLessons = Math.max(1, mod.lessons.length);
    const bounded = Math.min(dto.completedCount, totalLessons);

    const existing = await this.prisma.learningProgress.findUnique({
      where: { userId_moduleId: { userId: actor.id, moduleId } },
    });

    const record = await this.prisma.learningProgress.upsert({
      where: { userId_moduleId: { userId: actor.id, moduleId } },
      update: {
        completedCount: Math.max(existing?.completedCount ?? 0, bounded),
        totalLessons,
        moduleVersion: mod.currentVersion,
      },
      create: {
        userId: actor.id,
        workshopId: dto.workshopId,
        moduleId,
        moduleVersion: mod.currentVersion,
        completedCount: bounded,
        totalLessons,
        isCompleted: false,
      },
    });

    return { progress: record };
  }

  async submitQuiz(
    actor: AuthenticatedActor,
    moduleId: string,
    dto: SubmitQuizDto,
  ) {
    await this.scopeService.assertWorkshopAccess(actor, dto.workshopId);

    const mod = await this.prisma.learningModule.findUnique({
      where: { id: moduleId },
      include: {
        lessons: true,
        versions: { orderBy: { version: 'desc' }, take: 1 },
        questions: { orderBy: { sortOrder: 'asc' } },
      },
    });
    if (!mod) throw new NotFoundException('Learning module not found');
    if (mod.questions.length === 0) {
      throw new BadRequestException('No quiz questions configured for module');
    }
    if (dto.answers.length !== mod.questions.length) {
      throw new BadRequestException(
        `Expected ${mod.questions.length} answers, received ${dto.answers.length}`,
      );
    }

    let correct = 0;
    const feedback = mod.questions.map((q, idx) => {
      const isCorrect = dto.answers[idx] === q.correctIndex;
      if (isCorrect) correct += 1;
      return {
        questionId: q.id,
        isCorrect,
        explanation: q.explanation,
      };
    });

    const scorePct = Math.round((correct / mod.questions.length) * 100);
    const passThreshold = mod.versions[0]?.passScorePct ?? 70;
    const passed = scorePct >= passThreshold;

    const attempt = await this.prisma.assessmentAttempt.create({
      data: {
        userId: actor.id,
        workshopId: dto.workshopId,
        moduleId,
        moduleVersion: mod.currentVersion,
        scorePct,
        passed,
        submittedIndex: dto.answers,
      },
    });

    if (passed) {
      const totalLessons = Math.max(1, mod.lessons.length);
      await this.prisma.learningProgress.upsert({
        where: { userId_moduleId: { userId: actor.id, moduleId } },
        update: {
          completedCount: totalLessons,
          totalLessons,
          isCompleted: true,
          completedAt: new Date(),
        },
        create: {
          userId: actor.id,
          workshopId: dto.workshopId,
          moduleId,
          moduleVersion: mod.currentVersion,
          completedCount: totalLessons,
          totalLessons,
          isCompleted: true,
          completedAt: new Date(),
        },
      });
    }

    return {
      attempt,
      passed,
      scorePct,
      passThreshold,
      feedback,
      note: 'Knowledge assessment completion does not automatically award practical competency.',
    };
  }

  async recordPracticalAssessment(
    actor: AuthenticatedActor,
    dto: RecordPracticalAssessmentDto,
  ) {
    if (actor.id === dto.userId) {
      throw new ForbiddenException(
        'Mechanics cannot self-certify or approve their own practical assessment',
      );
    }
    if (dto.targetLevel === RecognitionTier.PARTNER) {
      throw new BadRequestException(
        'PARTNER is a workshop participation designation, not a practical competency level',
      );
    }

    await this.scopeService.assertWorkshopAccess(actor, dto.workshopId);

    const member = await this.prisma.workshopMember.findUnique({
      where: {
        workshopId_userId: { workshopId: dto.workshopId, userId: dto.userId },
      },
    });
    if (!member) {
      throw new BadRequestException(
        'Target user is not a member of the specified workshop',
      );
    }

    const assessment = await this.prisma.practicalSkillAssessment.create({
      data: {
        userId: dto.userId,
        workshopId: dto.workshopId,
        assessorId: actor.id,
        targetLevel: dto.targetLevel,
        assessmentVersion: dto.assessmentVersion ?? 'RUBRIC-v1.0',
        rubricScores: dto.rubricScores,
        outcome: dto.outcome,
        evidenceNotes: dto.evidenceNotes.trim(),
      },
    });

    await this.prisma.auditLog.create({
      data: {
        actorId: actor.id,
        action: 'PRACTICAL_ASSESSMENT_RECORDED',
        entityType: 'PracticalSkillAssessment',
        entityId: assessment.id,
        metadata: {
          targetUserId: dto.userId,
          targetLevel: dto.targetLevel,
          outcome: dto.outcome,
        },
      },
    });

    await this.prisma.notification.upsert({
      where: { dedupeKey: `practical-${assessment.id}` },
      update: {},
      create: {
        userId: dto.userId,
        eventType: 'PRACTICAL_ASSESSMENT_RECORDED',
        dedupeKey: `practical-${assessment.id}`,
        title: `Practical Assessment: ${dto.outcome === PracticalOutcome.COMPETENT ? 'Competent' : 'Feedback Recorded'}`,
        body: `Your ${dto.targetLevel} practical competency assessment has been recorded by an authorized assessor.`,
        linkPath: '/m/learning',
      },
    });

    return { assessment };
  }

  async listPracticalAssessments(actor: AuthenticatedActor, workshopId?: string) {
    if (workshopId) {
      await this.scopeService.assertWorkshopAccess(actor, workshopId);
      const items = await this.prisma.practicalSkillAssessment.findMany({
        where: { workshopId },
        orderBy: { assessedAt: 'desc' },
      });
      return { assessments: items };
    }

    const isNational = actor.roleAssignments.some(
      (r) => r.role === Role.NATIONAL_ADMIN,
    );
    const regionIds = actor.roleAssignments
      .filter((r) => r.scopeType === 'REGION')
      .map((r) => r.scopeId);

    const items = await this.prisma.practicalSkillAssessment.findMany({
      where: isNational
        ? {}
        : regionIds.length > 0
          ? { workshop: { regionId: { in: regionIds } } }
          : { userId: actor.id },
      include: {
        workshop: { select: { name: true, influenceId: true } },
      },
      orderBy: { assessedAt: 'desc' },
      take: 50,
    });
    return { assessments: items };
  }
}
