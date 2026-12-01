import { Injectable } from '@nestjs/common';
import { Role } from '@prisma/client';
import { AuthenticatedActor } from '../common/decorators/current-user.decorator';
import { ScopeService } from '../common/guards/scope.service';
import { PrismaService } from '../prisma/prisma.service';
import { CreateTyreHealthCheckDto } from './tyre-health.dto';

@Injectable()
export class TyreHealthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly scopeService: ScopeService,
  ) {}

  async createCheck(actor: AuthenticatedActor, dto: CreateTyreHealthCheckDto) {
    await this.scopeService.assertWorkshopAccess(actor, dto.workshopId);

    if (dto.clientOperationId) {
      const existing = await this.prisma.tyreHealthCheck.findUnique({
        where: { clientOperationId: dto.clientOperationId },
        include: { observations: true },
      });
      if (existing) {
        return { healthCheck: existing, deduplicated: true };
      }
    }

    const healthCheck = await this.prisma.tyreHealthCheck.create({
      data: {
        workshopId: dto.workshopId,
        recordedById: actor.id,
        clientOperationId: dto.clientOperationId ?? null,
        vehicleCategory: dto.vehicleCategory,
        tyrePosition: dto.tyrePosition.trim(),
        tyreSize: dto.tyreSize?.trim() || null,
        pressurePsi: dto.pressurePsi ?? null,
        outcome: dto.outcome,
        notes: dto.notes?.trim() || null,
        observations: {
          create: dto.observations.map((o) => ({
            aspect: o.aspect,
            state: o.state,
            detail: o.detail?.trim() || null,
          })),
        },
      },
      include: { observations: true },
    });

    // Never auto-generates referrals, purchases, or advocacy events
    return {
      healthCheck,
      deduplicated: false,
      disclaimer:
        'Brand-neutral workshop observation summary only. Not an official safety certification. Customer remains free to choose any brand or dealer.',
    };
  }

  async listChecks(actor: AuthenticatedActor, workshopId?: string) {
    if (workshopId) {
      await this.scopeService.assertWorkshopAccess(actor, workshopId);
      const checks = await this.prisma.tyreHealthCheck.findMany({
        where: { workshopId },
        include: { observations: true },
        orderBy: { recordedAt: 'desc' },
        take: 50,
      });
      return { checks };
    }

    const isNational = actor.roleAssignments.some(
      (r) => r.role === Role.NATIONAL_ADMIN,
    );
    const regionIds = actor.roleAssignments
      .filter((r) => r.scopeType === 'REGION')
      .map((r) => r.scopeId);

    const checks = await this.prisma.tyreHealthCheck.findMany({
      where: isNational
        ? {}
        : regionIds.length > 0
          ? { workshop: { regionId: { in: regionIds } } }
          : { recordedById: actor.id },
      include: {
        observations: true,
        workshop: { select: { name: true, influenceId: true } },
      },
      orderBy: { recordedAt: 'desc' },
      take: 50,
    });
    return { checks };
  }
}
