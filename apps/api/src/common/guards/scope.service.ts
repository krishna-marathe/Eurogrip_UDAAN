import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, Role, ScopeType } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthenticatedActor } from '../decorators/current-user.decorator';

export interface WorkshopScopeTarget {
  id: string;
  regionId: string;
  clusterId: string;
  dealerHubId: string | null;
}

@Injectable()
export class ScopeService {
  constructor(private readonly prisma: PrismaService) {}

  hasNationalScope(actor: AuthenticatedActor): boolean {
    return actor.roleAssignments.some(
      (ra) =>
        ra.role === Role.NATIONAL_ADMIN && ra.scopeType === ScopeType.NATIONAL,
    );
  }

  getScopedIds(
    actor: AuthenticatedActor,
    scopeType: ScopeType,
    roles?: Role[],
  ): string[] {
    return actor.roleAssignments
      .filter(
        (ra) =>
          ra.scopeType === scopeType && (!roles || roles.includes(ra.role)),
      )
      .map((ra) => ra.scopeId);
  }

  /**
   * Build a Prisma WorkshopWhereInput enforcing actor role + territory/ownership.
   */
  buildWorkshopScopeWhere(actor: AuthenticatedActor): Prisma.WorkshopWhereInput {
    if (this.hasNationalScope(actor)) {
      return {};
    }

    const regionIds = this.getScopedIds(actor, ScopeType.REGION);
    const clusterIds = this.getScopedIds(actor, ScopeType.CLUSTER);
    const dealerHubIds = this.getScopedIds(actor, ScopeType.DEALER_HUB);
    const workshopIds = this.getScopedIds(actor, ScopeType.WORKSHOP);

    const orClauses: Prisma.WorkshopWhereInput[] = [];

    if (regionIds.length > 0) {
      orClauses.push({ regionId: { in: regionIds } });
    }
    if (clusterIds.length > 0) {
      orClauses.push({ clusterId: { in: clusterIds } });
    }
    if (dealerHubIds.length > 0) {
      orClauses.push({ dealerHubId: { in: dealerHubIds } });
    }
    if (workshopIds.length > 0) {
      orClauses.push({ id: { in: workshopIds } });
    }

    orClauses.push({
      members: {
        some: { userId: actor.id },
      },
    });

    return { OR: orClauses };
  }

  async assertCanAccessWorkshop(
    actor: AuthenticatedActor,
    workshop: WorkshopScopeTarget,
  ): Promise<void> {
    if (this.hasNationalScope(actor)) {
      return;
    }

    const regionIds = this.getScopedIds(actor, ScopeType.REGION);
    if (regionIds.includes(workshop.regionId)) return;

    const clusterIds = this.getScopedIds(actor, ScopeType.CLUSTER);
    if (clusterIds.includes(workshop.clusterId)) return;

    const dealerHubIds = this.getScopedIds(actor, ScopeType.DEALER_HUB);
    if (workshop.dealerHubId && dealerHubIds.includes(workshop.dealerHubId)) {
      return;
    }

    const workshopIds = this.getScopedIds(actor, ScopeType.WORKSHOP);
    if (workshopIds.includes(workshop.id)) return;

    const membership = await this.prisma.workshopMember.findUnique({
      where: {
        workshopId_userId: { workshopId: workshop.id, userId: actor.id },
      },
    });
    if (membership) return;

    throw new ForbiddenException(
      'Access denied: workshop is outside your authorized scope',
    );
  }

  async assertWorkshopAccess(
    actor: AuthenticatedActor,
    workshopId: string,
  ): Promise<WorkshopScopeTarget> {
    const workshop = await this.prisma.workshop.findUnique({
      where: { id: workshopId },
      select: { id: true, regionId: true, clusterId: true, dealerHubId: true },
    });
    if (!workshop) {
      throw new NotFoundException('Workshop not found');
    }
    await this.assertCanAccessWorkshop(actor, workshop);
    return workshop;
  }

  assertRegionAccess(actor: AuthenticatedActor, regionId: string): void {
    if (this.hasNationalScope(actor)) {
      return;
    }
    const regionIds = this.getScopedIds(actor, ScopeType.REGION);
    if (!regionIds.includes(regionId)) {
      throw new ForbiddenException(
        'Access denied: resource belongs to another region',
      );
    }
  }

  /**
   * Resolve and authorize region/cluster/dealerHub for workshop onboarding.
   * Prevents client payload spoofing into unauthorized territories.
   */
  async resolveOnboardingTerritory(
    actor: AuthenticatedActor,
    requestedDealerHubId?: string,
  ): Promise<{ regionId: string; clusterId: string; dealerHubId: string }> {
    const dealerHubIds = this.getScopedIds(actor, ScopeType.DEALER_HUB, [
      Role.DEALER,
    ]);
    const clusterIds = this.getScopedIds(actor, ScopeType.CLUSTER, [
      Role.FIELD_REP,
    ]);
    const regionIds = this.getScopedIds(actor, ScopeType.REGION, [
      Role.REGIONAL_ADMIN,
    ]);

    let targetHubId = requestedDealerHubId;

    if (!targetHubId && dealerHubIds.length > 0) {
      targetHubId = dealerHubIds[0];
    }

    if (!targetHubId && clusterIds.length > 0) {
      const firstHub = await this.prisma.dealerHub.findFirst({
        where: { clusterId: { in: clusterIds } },
        orderBy: { code: 'asc' },
      });
      if (firstHub) targetHubId = firstHub.id;
    }

    if (!targetHubId) {
      throw new BadRequestException('A valid dealerHubId is required');
    }

    const hub = await this.prisma.dealerHub.findUnique({
      where: { id: targetHubId },
    });
    if (!hub) {
      throw new BadRequestException('Invalid dealerHubId');
    }

    if (this.hasNationalScope(actor)) {
      return {
        regionId: hub.regionId,
        clusterId: hub.clusterId,
        dealerHubId: hub.id,
      };
    }

    if (regionIds.includes(hub.regionId)) {
      return {
        regionId: hub.regionId,
        clusterId: hub.clusterId,
        dealerHubId: hub.id,
      };
    }

    if (clusterIds.includes(hub.clusterId)) {
      return {
        regionId: hub.regionId,
        clusterId: hub.clusterId,
        dealerHubId: hub.id,
      };
    }

    if (dealerHubIds.includes(hub.id)) {
      return {
        regionId: hub.regionId,
        clusterId: hub.clusterId,
        dealerHubId: hub.id,
      };
    }

    throw new ForbiddenException(
      'Access denied: cannot register a workshop in an unauthorized territory or dealer hub',
    );
  }
}
