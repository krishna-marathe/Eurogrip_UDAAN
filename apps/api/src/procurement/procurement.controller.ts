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
  CreateProcurementBatchDto,
  CreatePurchaseOrderDto,
  ReconcileInvoiceDto,
  ReceiveGoodsDto,
} from './dto/procurement.dto';
import { ProcurementService } from './procurement.service';

@ApiTags('procurement')
@Controller()
@UseGuards(AuthGuard, RolesGuard)
export class ProcurementController {
  constructor(private readonly procurementService: ProcurementService) {}

  @Get('suppliers')
  @Roles(Role.REGIONAL_ADMIN, Role.NATIONAL_ADMIN, Role.DISTRIBUTOR)
  @ApiOperation({ summary: 'List active synthetic suppliers' })
  async suppliers(@CurrentUser() actor: AuthenticatedActor) {
    return this.procurementService.listSuppliers(actor);
  }

  @Get('distributors')
  @Roles(Role.REGIONAL_ADMIN, Role.NATIONAL_ADMIN, Role.DISTRIBUTOR)
  @ApiOperation({ summary: 'List distributors in actor scope' })
  async distributors(@CurrentUser() actor: AuthenticatedActor) {
    return this.procurementService.listDistributors(actor);
  }

  @Get('procurement/queue')
  @Roles(Role.REGIONAL_ADMIN, Role.NATIONAL_ADMIN)
  @ApiOperation({
    summary: 'List approved allocations awaiting procurement batching',
  })
  async queue(@CurrentUser() actor: AuthenticatedActor) {
    return this.procurementService.getProcurementQueue(actor);
  }

  @Post('procurement/batches')
  @Roles(Role.REGIONAL_ADMIN, Role.NATIONAL_ADMIN)
  @ApiOperation({ summary: 'Create consolidated procurement batch' })
  async createBatch(
    @CurrentUser() actor: AuthenticatedActor,
    @Body() dto: CreateProcurementBatchDto,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    return this.procurementService.createBatch(actor, dto, idempotencyKey);
  }

  @Get('procurement/batches')
  @Roles(Role.REGIONAL_ADMIN, Role.NATIONAL_ADMIN, Role.DISTRIBUTOR)
  @ApiOperation({ summary: 'List procurement batches' })
  async listBatches(@CurrentUser() actor: AuthenticatedActor) {
    return this.procurementService.listBatches(actor);
  }

  @Get('procurement/batches/:id')
  @Roles(Role.REGIONAL_ADMIN, Role.NATIONAL_ADMIN, Role.DISTRIBUTOR)
  @ApiOperation({ summary: 'Get procurement batch details' })
  async getBatch(
    @CurrentUser() actor: AuthenticatedActor,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.procurementService.getBatchById(actor, id);
  }

  @Post('purchase-orders')
  @Roles(Role.REGIONAL_ADMIN, Role.NATIONAL_ADMIN)
  @ApiOperation({ summary: 'Create simulated supplier purchase order' })
  async createPo(
    @CurrentUser() actor: AuthenticatedActor,
    @Body() dto: CreatePurchaseOrderDto,
  ) {
    return this.procurementService.createPurchaseOrder(actor, dto);
  }

  @Post('purchase-orders/:id/confirm')
  @Roles(Role.REGIONAL_ADMIN, Role.NATIONAL_ADMIN)
  @ApiOperation({
    summary: 'Confirm purchase order (transfers RESERVED -> COMMITTED)',
  })
  async confirmPo(
    @CurrentUser() actor: AuthenticatedActor,
    @Param('id', ParseUUIDPipe) id: string,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    return this.procurementService.confirmPurchaseOrder(
      actor,
      id,
      idempotencyKey,
    );
  }

  @Get('purchase-orders')
  @Roles(Role.REGIONAL_ADMIN, Role.NATIONAL_ADMIN, Role.DISTRIBUTOR)
  @ApiOperation({ summary: 'List scoped purchase orders' })
  async listPos(@CurrentUser() actor: AuthenticatedActor) {
    return this.procurementService.listPurchaseOrders(actor);
  }

  @Get('purchase-orders/:id')
  @Roles(Role.REGIONAL_ADMIN, Role.NATIONAL_ADMIN, Role.DISTRIBUTOR)
  @ApiOperation({ summary: 'Get purchase order details' })
  async getPo(
    @CurrentUser() actor: AuthenticatedActor,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.procurementService.getPurchaseOrderById(actor, id);
  }

  @Post('purchase-orders/:id/receipts')
  @Roles(Role.DISTRIBUTOR, Role.REGIONAL_ADMIN, Role.NATIONAL_ADMIN)
  @ApiOperation({ summary: 'Record distributor goods receipt against PO' })
  async receiveGoods(
    @CurrentUser() actor: AuthenticatedActor,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReceiveGoodsDto,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    return this.procurementService.receiveGoods(
      actor,
      id,
      dto,
      idempotencyKey,
    );
  }

  @Post('purchase-orders/:id/reconcile')
  @Roles(Role.REGIONAL_ADMIN, Role.NATIONAL_ADMIN)
  @ApiOperation({
    summary: 'Reconcile synthetic supplier invoice (COMMITTED -> SPENT)',
  })
  async reconcileInvoice(
    @CurrentUser() actor: AuthenticatedActor,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReconcileInvoiceDto,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    return this.procurementService.reconcileInvoice(
      actor,
      id,
      dto,
      idempotencyKey,
    );
  }
}
