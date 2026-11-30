import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  AuthenticatedActor,
  CurrentUser,
} from '../common/decorators/current-user.decorator';
import { AuthGuard } from '../common/guards/auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { ScopeService } from '../common/guards/scope.service';
import { PrismaService } from '../prisma/prisma.service';

@ApiTags('workshops')
@Controller('workshops')
@UseGuards(AuthGuard, RolesGuard)
export class WorkshopsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly scopeService: ScopeService,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'List workshops visible within the authenticated actor scope',
  })
  async list(@CurrentUser() actor: AuthenticatedActor) {
    const where = this.scopeService.buildWorkshopScopeWhere(actor);
    const workshops = await this.prisma.workshop.findMany({
      where,
      orderBy: { name: 'asc' },
      include: {
        region: { select: { id: true, code: true, name: true } },
        cluster: { select: { id: true, code: true, name: true } },
        dealerHub: { select: { id: true, code: true, name: true } },
        growthPassport: { select: { id: true, tierLabel: true, issuedAt: true } },
      },
    });
    return { data: workshops, meta: { total: workshops.length } };
  }
}
