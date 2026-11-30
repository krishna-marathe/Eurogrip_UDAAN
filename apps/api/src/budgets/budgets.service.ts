import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { BudgetLedgerEventType, ScopeType } from '@prisma/client';
import { AuthenticatedActor } from '../common/decorators/current-user.decorator';
import { ScopeService } from '../common/guards/scope.service';
import { PrismaService } from '../prisma/prisma.service';

export function computeAvailablePaise(b: {
  allocatedPaise: number;
  reservedPaise: number;
  committedPaise: number;
  spentPaise: number;
}): number {
  return b.allocatedPaise - b.reservedPaise - b.committedPaise - b.spentPaise;
}

@Injectable()
export class BudgetsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly scopeService: ScopeService,
  ) {}

  async listBudgets(actor: AuthenticatedActor) {
    const isNational = this.scopeService.hasNationalScope(actor);
    const regionIds = this.scopeService.getScopedIds(actor, ScopeType.REGION);

    const budgets = await this.prisma.budget.findMany({
      where: isNational ? {} : { regionId: { in: regionIds } },
      include: { region: { select: { id: true, code: true, name: true } } },
      orderBy: [{ fiscalYear: 'desc' }, { region: { name: 'asc' } }],
    });

    return {
      data: budgets.map((b) => ({
        ...b,
        availablePaise: computeAvailablePaise(b),
      })),
    };
  }

  async getBudgetById(actor: AuthenticatedActor, id: string) {
    const budget = await this.prisma.budget.findUnique({
      where: { id },
      include: {
        region: { select: { id: true, code: true, name: true } },
        reservations: {
          orderBy: { createdAt: 'desc' },
          take: 25,
          include: {
            allocation: {
              select: {
                id: true,
                workshopId: true,
                approvedTotalPaise: true,
                status: true,
                workshop: { select: { name: true, influenceId: true } },
                catalogItem: { select: { name: true, sku: true } },
              },
            },
          },
        },
      },
    });

    if (!budget) {
      throw new NotFoundException('Budget not found');
    }

    this.scopeService.assertRegionAccess(actor, budget.regionId);

    return {
      budget: {
        ...budget,
        availablePaise: computeAvailablePaise(budget),
      },
    };
  }

  async getBudgetLedger(actor: AuthenticatedActor, id: string) {
    const budget = await this.prisma.budget.findUnique({ where: { id } });
    if (!budget) {
      throw new NotFoundException('Budget not found');
    }
    this.scopeService.assertRegionAccess(actor, budget.regionId);

    const entries = await this.prisma.budgetLedger.findMany({
      where: { budgetId: id },
      orderBy: { createdAt: 'desc' },
      include: {
        actor: { select: { id: true, username: true, displayName: true } },
      },
    });

    return { data: entries };
  }

  async adjustBudget(
    actor: AuthenticatedActor,
    id: string,
    deltaPaise: number,
    notes: string,
  ) {
    if (!Number.isInteger(deltaPaise) || deltaPaise === 0) {
      throw new BadRequestException('deltaPaise must be a non-zero integer');
    }
    if (!notes?.trim()) {
      throw new BadRequestException('Adjustment notes are required');
    }

    return this.prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<
        Array<{
          id: string;
          allocatedPaise: number;
          reservedPaise: number;
          committedPaise: number;
          spentPaise: number;
        }>
      >`SELECT id, "allocatedPaise", "reservedPaise", "committedPaise", "spentPaise" FROM "Budget" WHERE id = ${id}::uuid FOR UPDATE`;

      const locked = rows[0];
      if (!locked) {
        throw new NotFoundException('Budget not found');
      }

      const nextAllocated = locked.allocatedPaise + deltaPaise;
      const nextAvailable =
        nextAllocated -
        locked.reservedPaise -
        locked.committedPaise -
        locked.spentPaise;

      if (nextAllocated < 0 || nextAvailable < 0) {
        throw new ConflictException(
          'Budget adjustment would result in negative available funds',
        );
      }

      const updated = await tx.budget.update({
        where: { id },
        data: { allocatedPaise: nextAllocated },
      });

      await tx.budgetLedger.create({
        data: {
          budgetId: id,
          eventType: BudgetLedgerEventType.ADJUST,
          amountPaise: deltaPaise,
          balanceAfterPaise: nextAvailable,
          referenceType: 'BUDGET_ADJUSTMENT',
          referenceId: id,
          actorId: actor.id,
          notes: notes.trim(),
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: actor.id,
          action: 'BUDGET_ADJUSTED',
          entityType: 'Budget',
          entityId: id,
          metadata: { deltaPaise, nextAllocated, nextAvailable, notes },
        },
      });

      return {
        budget: {
          ...updated,
          availablePaise: nextAvailable,
        },
      };
    });
  }
}
