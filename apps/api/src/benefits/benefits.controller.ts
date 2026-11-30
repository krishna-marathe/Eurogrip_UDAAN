import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import {
  AuthenticatedActor,
  CurrentUser,
} from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { AuthGuard } from '../common/guards/auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { BenefitsService } from './benefits.service';
import {
  ApproveBenefitRequestDto,
  CreateBenefitRequestDto,
  DecisionReasonDto,
  ListBenefitRequestsQueryDto,
  ReviewNeedAssessmentDto,
  UpdateCatalogItemDto,
} from './dto/benefit.dto';

@ApiTags('benefits')
@Controller()
@UseGuards(AuthGuard, RolesGuard)
export class BenefitsController {
  constructor(private readonly benefitsService: BenefitsService) {}

  @Get('benefits/catalog')
  @ApiOperation({ summary: 'List functional equipment support catalog' })
  async catalog(@Query('includeInactive') includeInactive?: string) {
    return this.benefitsService.listCatalog(includeInactive === 'true');
  }

  @Patch('benefits/catalog/:id')
  @Roles(Role.NATIONAL_ADMIN)
  @ApiOperation({
    summary: 'Update catalog item price/status (creates immutable version)',
  })
  async updateCatalogItem(
    @CurrentUser() actor: AuthenticatedActor,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCatalogItemDto,
  ) {
    return this.benefitsService.updateCatalogItem(actor, id, dto);
  }

  @Get('workshops/:id/benefit-recommendations')
  @ApiOperation({
    summary: 'Get rule-based equipment recommendations from Growth Passport',
  })
  async recommendations(
    @CurrentUser() actor: AuthenticatedActor,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.benefitsService.getRecommendations(actor, id);
  }

  @Get('workshops/:id/allocations')
  @ApiOperation({
    summary: 'List approved benefit allocations for a workshop',
  })
  async allocations(
    @CurrentUser() actor: AuthenticatedActor,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.benefitsService.listWorkshopAllocations(actor, id);
  }

  @Post('benefit-requests')
  @Roles(
    Role.MECHANIC,
    Role.DEALER,
    Role.FIELD_REP,
    Role.REGIONAL_ADMIN,
    Role.NATIONAL_ADMIN,
  )
  @ApiOperation({ summary: 'Submit a functional equipment support request' })
  async createRequest(
    @CurrentUser() actor: AuthenticatedActor,
    @Body() dto: CreateBenefitRequestDto,
  ) {
    return this.benefitsService.createRequest(actor, dto);
  }

  @Get('benefit-requests')
  @ApiOperation({ summary: 'List scoped benefit requests' })
  async listRequests(
    @CurrentUser() actor: AuthenticatedActor,
    @Query() query: ListBenefitRequestsQueryDto,
  ) {
    return this.benefitsService.listRequests(actor, query);
  }

  @Get('benefit-requests/:id')
  @ApiOperation({ summary: 'Get benefit request details, N2V score, and budget' })
  async getRequest(
    @CurrentUser() actor: AuthenticatedActor,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.benefitsService.getRequestById(actor, id);
  }

  @Post('benefit-requests/:id/review')
  @Roles(Role.FIELD_REP, Role.REGIONAL_ADMIN, Role.NATIONAL_ADMIN)
  @ApiOperation({
    summary: 'Submit 5-factor Needs-to-Value assessment (server-computed score)',
  })
  async reviewRequest(
    @CurrentUser() actor: AuthenticatedActor,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReviewNeedAssessmentDto,
  ) {
    return this.benefitsService.reviewRequest(actor, id, dto);
  }

  @Post('benefit-requests/:id/approve')
  @Roles(Role.REGIONAL_ADMIN, Role.NATIONAL_ADMIN)
  @ApiOperation({
    summary:
      'Atomically approve benefit request and reserve regional budget (Idempotency-Key required)',
  })
  async approveRequest(
    @CurrentUser() actor: AuthenticatedActor,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ApproveBenefitRequestDto,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    return this.benefitsService.approveRequest(actor, id, dto, idempotencyKey);
  }

  @Post('benefit-requests/:id/waitlist')
  @Roles(Role.REGIONAL_ADMIN, Role.NATIONAL_ADMIN)
  @ApiOperation({ summary: 'Waitlist a benefit request without reserving funds' })
  async waitlistRequest(
    @CurrentUser() actor: AuthenticatedActor,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: DecisionReasonDto,
  ) {
    return this.benefitsService.waitlistOrReject(actor, id, 'WAITLISTED', dto);
  }

  @Post('benefit-requests/:id/reject')
  @Roles(Role.REGIONAL_ADMIN, Role.NATIONAL_ADMIN)
  @ApiOperation({ summary: 'Reject a benefit request with required reason' })
  async rejectRequest(
    @CurrentUser() actor: AuthenticatedActor,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: DecisionReasonDto,
  ) {
    return this.benefitsService.waitlistOrReject(actor, id, 'REJECTED', dto);
  }

  @Post('benefit-requests/:id/cancel')
  @Roles(
    Role.MECHANIC,
    Role.DEALER,
    Role.FIELD_REP,
    Role.REGIONAL_ADMIN,
    Role.NATIONAL_ADMIN,
  )
  @ApiOperation({
    summary:
      'Cancel request and atomically release any reserved funds (Idempotency-Key required)',
  })
  async cancelRequest(
    @CurrentUser() actor: AuthenticatedActor,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: DecisionReasonDto,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    return this.benefitsService.cancelRequest(actor, id, dto, idempotencyKey);
  }
}
