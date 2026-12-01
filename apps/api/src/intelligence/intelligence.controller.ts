import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { Response } from 'express';
import {
  AuthenticatedActor,
  CurrentUser,
} from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { AuthGuard } from '../common/guards/auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import {
  AddPilotObservationDto,
  AnalyticsFilterDto,
  CalculateScenarioDto,
  CreatePilotDto,
  ReviewFraudCaseDto,
  SaveScenarioDto,
} from './dto/intelligence.dto';
import { IntelligenceService } from './intelligence.service';

@ApiTags('intelligence')
@Controller()
@UseGuards(AuthGuard, RolesGuard)
export class IntelligenceController {
  constructor(private readonly intelligenceService: IntelligenceService) {}

  @Get('analytics/overview')
  @Roles(Role.NATIONAL_ADMIN, Role.REGIONAL_ADMIN)
  @ApiOperation({ summary: 'Executive operational overview analytics' })
  getOverview(
    @CurrentUser() actor: AuthenticatedActor,
    @Query() filters: AnalyticsFilterDto,
  ) {
    return this.intelligenceService.getOverview(actor, filters);
  }

  @Get('analytics/growth')
  @Roles(Role.NATIONAL_ADMIN, Role.REGIONAL_ADMIN)
  @ApiOperation({ summary: 'Mechanic growth, progression and retention analytics' })
  getGrowthAnalytics(
    @CurrentUser() actor: AuthenticatedActor,
    @Query() filters: AnalyticsFilterDto,
  ) {
    return this.intelligenceService.getGrowthAnalytics(actor, filters);
  }

  @Get('analytics/procurement')
  @Roles(Role.NATIONAL_ADMIN, Role.REGIONAL_ADMIN)
  @ApiOperation({ summary: 'Procurement, delivery SLA and verification analytics' })
  getProcurementAnalytics(
    @CurrentUser() actor: AuthenticatedActor,
    @Query() filters: AnalyticsFilterDto,
  ) {
    return this.intelligenceService.getProcurementAnalytics(actor, filters);
  }

  @Get('analytics/advocacy')
  @Roles(Role.NATIONAL_ADMIN, Role.REGIONAL_ADMIN)
  @ApiOperation({ summary: 'Advocacy funnel, attribution and conversion analytics' })
  getAdvocacyAnalytics(
    @CurrentUser() actor: AuthenticatedActor,
    @Query() filters: AnalyticsFilterDto,
  ) {
    return this.intelligenceService.getAdvocacyAnalytics(actor, filters);
  }

  @Get('analytics/dealers')
  @Roles(Role.NATIONAL_ADMIN, Role.REGIONAL_ADMIN)
  @ApiOperation({ summary: 'Dealer network fulfilment and verification analytics' })
  getDealerPerformance(
    @CurrentUser() actor: AuthenticatedActor,
    @Query() filters: AnalyticsFilterDto,
  ) {
    return this.intelligenceService.getDealerPerformance(actor, filters);
  }

  @Get('analytics/engagement')
  @Roles(Role.NATIONAL_ADMIN, Role.REGIONAL_ADMIN)
  @ApiOperation({ summary: 'Phase 7 recurring learning, recognition, tyre-health and support analytics' })
  getEngagementAnalytics(
    @CurrentUser() actor: AuthenticatedActor,
    @Query() filters: AnalyticsFilterDto,
  ) {
    return this.intelligenceService.getEngagementAnalytics(actor, filters);
  }

  @Get('analytics/financials')
  @Roles(Role.NATIONAL_ADMIN, Role.REGIONAL_ADMIN)
  @ApiOperation({ summary: 'Budget utilization, cost per active workshop and ledger financials' })
  getFinancials(
    @CurrentUser() actor: AuthenticatedActor,
    @Query() filters: AnalyticsFilterDto,
  ) {
    return this.intelligenceService.getFinancials(actor, filters);
  }

  @Get('pilots')
  @Roles(Role.NATIONAL_ADMIN, Role.REGIONAL_ADMIN)
  @ApiOperation({ summary: 'List pilot cohorts for DiD impact evaluation' })
  listPilots() {
    return this.intelligenceService.listPilots();
  }

  @Post('pilots')
  @Roles(Role.NATIONAL_ADMIN)
  @ApiOperation({ summary: 'Create a new pilot cohort' })
  createPilot(
    @CurrentUser() actor: AuthenticatedActor,
    @Body() dto: CreatePilotDto,
  ) {
    return this.intelligenceService.createPilot(actor, dto);
  }

  @Post('pilots/:id/observations')
  @Roles(Role.NATIONAL_ADMIN, Role.REGIONAL_ADMIN)
  @ApiOperation({ summary: 'Record a baseline or endline observation for a pilot cohort' })
  addPilotObservation(
    @CurrentUser() actor: AuthenticatedActor,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AddPilotObservationDto,
  ) {
    return this.intelligenceService.addPilotObservation(actor, id, dto);
  }

  @Get('pilots/:id/impact')
  @Roles(Role.NATIONAL_ADMIN, Role.REGIONAL_ADMIN)
  @ApiOperation({ summary: 'Calculate Difference-in-Differences (DiD) impact for a pilot' })
  getPilotImpact(@Param('id', ParseUUIDPipe) id: string) {
    return this.intelligenceService.getPilotImpact(id);
  }

  @Get('financial-scenarios')
  @Roles(Role.NATIONAL_ADMIN, Role.REGIONAL_ADMIN)
  @ApiOperation({ summary: 'List saved financial scenarios and versions' })
  listScenarios() {
    return this.intelligenceService.listScenarios();
  }

  @Post('financial-scenarios/calculate')
  @Roles(Role.NATIONAL_ADMIN, Role.REGIONAL_ADMIN)
  @ApiOperation({ summary: 'Simulate financial scenario, budget affordability and 3-year rollout' })
  calculateScenario(@Body() dto: CalculateScenarioDto) {
    return this.intelligenceService.calculateScenario(dto);
  }

  @Post('financial-scenarios')
  @Roles(Role.NATIONAL_ADMIN)
  @ApiOperation({ summary: 'Save a new versioned financial scenario' })
  saveScenario(
    @CurrentUser() actor: AuthenticatedActor,
    @Body() dto: SaveScenarioDto,
  ) {
    return this.intelligenceService.saveScenario(actor, dto);
  }

  @Get('program-targets')
  @Roles(Role.NATIONAL_ADMIN, Role.REGIONAL_ADMIN)
  @ApiOperation({ summary: 'Get national GTM state targets vs observed enrolment' })
  getProgramTargets() {
    return this.intelligenceService.getProgramTargets();
  }

  @Get('expansion-readiness')
  @Roles(Role.NATIONAL_ADMIN, Role.REGIONAL_ADMIN)
  @ApiOperation({ summary: 'Evaluate 6 expansion readiness stage-gates' })
  getExpansionReadiness(@CurrentUser() actor: AuthenticatedActor) {
    return this.intelligenceService.getExpansionReadiness(actor);
  }

  @Get('fraud/cases')
  @Roles(Role.NATIONAL_ADMIN, Role.REGIONAL_ADMIN)
  @ApiOperation({ summary: 'List fraud review cases within actor scope' })
  listFraudCases(@CurrentUser() actor: AuthenticatedActor) {
    return this.intelligenceService.listFraudCases(actor);
  }

  @Get('fraud/cases/:id')
  @Roles(Role.NATIONAL_ADMIN, Role.REGIONAL_ADMIN)
  @ApiOperation({ summary: 'Get detailed fraud review case and decision history' })
  getFraudCaseById(
    @CurrentUser() actor: AuthenticatedActor,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.intelligenceService.getFraudCaseById(actor, id);
  }

  @Post('fraud/cases/:id/review')
  @Roles(Role.NATIONAL_ADMIN, Role.REGIONAL_ADMIN)
  @ApiOperation({ summary: 'Submit independent review decision for a fraud case' })
  reviewFraudCase(
    @CurrentUser() actor: AuthenticatedActor,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReviewFraudCaseDto,
  ) {
    return this.intelligenceService.reviewFraudCase(actor, id, dto);
  }

  @Get('reports/export')
  @Roles(Role.NATIONAL_ADMIN, Role.REGIONAL_ADMIN)
  @ApiOperation({ summary: 'Export sanitized CSV intelligence report and log audit event' })
  async exportReport(
    @CurrentUser() actor: AuthenticatedActor,
    @Query('reportType') reportType: string = 'workshops',
    @Query() filters: AnalyticsFilterDto,
    @Res() res: Response,
  ) {
    const csv = await this.intelligenceService.exportReport(
      actor,
      reportType,
      filters,
    );
    const safeType = reportType.replace(/[^a-zA-Z0-9_-]/g, '');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="udaan-${safeType || 'report'}.csv"`,
    );
    res.setHeader('Cache-Control', 'no-store');
    res.send(csv);
  }
}
