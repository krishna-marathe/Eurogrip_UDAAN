import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  ParseUUIDPipe,
  Post,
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
import {
  AcknowledgeHandoverDto,
  CompleteUtilizationReviewDto,
  CreateShipmentDto,
  InitiateHandoverDto,
} from './dto/logistics.dto';
import { LogisticsService } from './logistics.service';

@ApiTags('logistics')
@Controller()
@UseGuards(AuthGuard, RolesGuard)
export class LogisticsController {
  constructor(private readonly logisticsService: LogisticsService) {}

  @Get('inventory')
  @Roles(
    Role.DISTRIBUTOR,
    Role.DEALER,
    Role.REGIONAL_ADMIN,
    Role.NATIONAL_ADMIN,
  )
  @ApiOperation({ summary: 'List scoped inventory balances' })
  async inventory(@CurrentUser() actor: AuthenticatedActor) {
    return this.logisticsService.getInventory(actor);
  }

  @Get('inventory/movements')
  @Roles(
    Role.DISTRIBUTOR,
    Role.DEALER,
    Role.REGIONAL_ADMIN,
    Role.NATIONAL_ADMIN,
  )
  @ApiOperation({ summary: 'List append-only inventory movements' })
  async movements(@CurrentUser() actor: AuthenticatedActor) {
    return this.logisticsService.getInventoryMovements(actor);
  }

  @Post('shipments')
  @Roles(Role.DISTRIBUTOR, Role.REGIONAL_ADMIN, Role.NATIONAL_ADMIN)
  @ApiOperation({ summary: 'Create dealer shipment from received allocations' })
  async createShipment(
    @CurrentUser() actor: AuthenticatedActor,
    @Body() dto: CreateShipmentDto,
  ) {
    return this.logisticsService.createShipment(actor, dto);
  }

  @Get('shipments')
  @Roles(
    Role.DISTRIBUTOR,
    Role.DEALER,
    Role.REGIONAL_ADMIN,
    Role.NATIONAL_ADMIN,
  )
  @ApiOperation({ summary: 'List scoped shipments' })
  async listShipments(@CurrentUser() actor: AuthenticatedActor) {
    return this.logisticsService.listShipments(actor);
  }

  @Get('shipments/:id')
  @Roles(
    Role.DISTRIBUTOR,
    Role.DEALER,
    Role.REGIONAL_ADMIN,
    Role.NATIONAL_ADMIN,
  )
  @ApiOperation({ summary: 'Get shipment details' })
  async getShipment(
    @CurrentUser() actor: AuthenticatedActor,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.logisticsService.getShipmentById(actor, id);
  }

  @Post('shipments/:id/dispatch')
  @Roles(Role.DISTRIBUTOR, Role.REGIONAL_ADMIN, Role.NATIONAL_ADMIN)
  @ApiOperation({
    summary: 'Dispatch shipment (DISTRIBUTOR -> IN_TRANSIT)',
  })
  async dispatchShipment(
    @CurrentUser() actor: AuthenticatedActor,
    @Param('id', ParseUUIDPipe) id: string,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    return this.logisticsService.dispatchShipment(actor, id, idempotencyKey);
  }

  @Post('shipments/:id/receive')
  @Roles(Role.DEALER, Role.REGIONAL_ADMIN, Role.NATIONAL_ADMIN)
  @ApiOperation({
    summary: 'Confirm shipment receipt at Dealer Hub (IN_TRANSIT -> DEALER_HUB)',
  })
  async receiveShipment(
    @CurrentUser() actor: AuthenticatedActor,
    @Param('id', ParseUUIDPipe) id: string,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    return this.logisticsService.receiveShipment(actor, id, idempotencyKey);
  }

  @Post('handovers')
  @Roles(Role.DEALER, Role.REGIONAL_ADMIN, Role.NATIONAL_ADMIN)
  @ApiOperation({ summary: 'Initiate equipment handover to mechanic' })
  async initiateHandover(
    @CurrentUser() actor: AuthenticatedActor,
    @Body() dto: InitiateHandoverDto,
  ) {
    return this.logisticsService.initiateHandover(actor, dto);
  }

  @Get('handovers')
  @ApiOperation({ summary: 'List scoped equipment handovers' })
  async listHandovers(@CurrentUser() actor: AuthenticatedActor) {
    return this.logisticsService.listHandovers(actor);
  }

  @Post('handovers/:id/acknowledge')
  @Roles(Role.MECHANIC, Role.FIELD_REP)
  @ApiOperation({
    summary:
      'Mechanic (or assisted Field Rep) confirms equipment receipt; updates Growth Passport & creates utilization review',
  })
  async acknowledgeHandover(
    @CurrentUser() actor: AuthenticatedActor,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AcknowledgeHandoverDto,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    return this.logisticsService.acknowledgeHandover(
      actor,
      id,
      dto,
      idempotencyKey,
    );
  }

  @Get('workshops/:id/deliveries')
  @ApiOperation({ summary: 'Get procurement & delivery timeline for workshop' })
  async workshopDeliveries(
    @CurrentUser() actor: AuthenticatedActor,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.logisticsService.listWorkshopDeliveries(actor, id);
  }

  @Get('utilization-reviews')
  @ApiOperation({ summary: 'List scoped utilization reviews' })
  async listUtilization(@CurrentUser() actor: AuthenticatedActor) {
    return this.logisticsService.listUtilizationReviews(actor);
  }

  @Post('utilization-reviews/:id/complete')
  @ApiOperation({ summary: 'Complete 30-day post-delivery utilization review' })
  async completeUtilization(
    @CurrentUser() actor: AuthenticatedActor,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CompleteUtilizationReviewDto,
  ) {
    return this.logisticsService.completeUtilizationReview(actor, id, dto);
  }
}
