import { ForbiddenException, Injectable } from '@nestjs/common';
import { Prisma, Role, ScopeType } from '@prisma/client';
import { AuthenticatedActor } from '../decorators/current-user.decorator';

@Injectable()
export class ScopeService {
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
}
