import { Body, Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  AuthenticatedActor,
  CurrentUser,
} from '../common/decorators/current-user.decorator';
import { AuthGuard } from '../common/guards/auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { CreateTyreHealthCheckDto } from './tyre-health.dto';
import { TyreHealthService } from './tyre-health.service';

@ApiTags('tyre-health')
@Controller('tyre-health')
@UseGuards(AuthGuard, RolesGuard)
export class TyreHealthController {
  constructor(private readonly tyreHealthService: TyreHealthService) {}

  @Get('checks')
  @ApiOperation({ summary: 'List brand-neutral tyre health observations in scope' })
  listChecks(
    @CurrentUser() actor: AuthenticatedActor,
    @Query('workshopId') workshopId?: string,
  ) {
    return this.tyreHealthService.listChecks(actor, workshopId);
  }

  @Post('checks')
  @ApiOperation({ summary: 'Record a brand-neutral tyre health observation (idempotent)' })
  createCheck(
    @CurrentUser() actor: AuthenticatedActor,
    @Body() dto: CreateTyreHealthCheckDto,
  ) {
    return this.tyreHealthService.createCheck(actor, dto);
  }
}
