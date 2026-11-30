import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { Request, Response } from 'express';
import {
  AuthenticatedActor,
  CurrentUser,
} from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { AuthGuard } from '../common/guards/auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { AdvocacyService } from './advocacy.service';
import {
  ConfirmAvailabilityDto,
  ConfirmFulfilmentDto,
  CreateFulfilmentRequestDto,
  CreateReferralDto,
  PurchaseDecisionDto,
  ReversePurchaseDto,
  SubmitTyrePurchaseDto,
} from './dto/advocacy.dto';

@ApiTags('advocacy')
@Controller()
export class AdvocacyController {
  constructor(private readonly advocacyService: AdvocacyService) {}

  // Public customer endpoints (no auth required)
  @Get('public/referrals/:token')
  @ApiOperation({
    summary:
      'Anonymous public referral lookup (rate-limited, no-store, no private PII)',
  })
  async publicReferral(
    @Param('token') token: string,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    this.advocacyService.checkPublicRateLimit(ip);
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Referrer-Policy', 'no-referrer');
    return this.advocacyService.lookupPublicReferral(token);
  }

  @Get('dealers/nearby')
  @ApiOperation({
    summary: 'Discover participating dealers with straight-line distance (demo)',
  })
  async nearbyDealers(
    @Query('lat') lat?: string,
    @Query('lng') lng?: string,
    @Query('productId') productId?: string,
  ) {
    return this.advocacyService.findNearbyDealers(
      lat ? Number(lat) : undefined,
      lng ? Number(lng) : undefined,
      productId,
    );
  }

  // Products
  @Get('products')
  @UseGuards(AuthGuard)
  @ApiOperation({ summary: 'List synthetic two-wheeler tyre catalog' })
  async listProducts() {
    return this.advocacyService.listProducts();
  }

  @Get('products/:id')
  @UseGuards(AuthGuard)
  @ApiOperation({ summary: 'Get product details' })
  async getProduct(@Param('id', ParseUUIDPipe) id: string) {
    return this.advocacyService.getProductById(id);
  }

  @Post('dealers/:id/availability')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(Role.DEALER, Role.REGIONAL_ADMIN, Role.NATIONAL_ADMIN)
  @ApiOperation({ summary: 'Confirm dealer tyre availability' })
  async confirmAvailability(
    @CurrentUser() actor: AuthenticatedActor,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ConfirmAvailabilityDto,
  ) {
    return this.advocacyService.confirmDealerAvailability(actor, id, dto);
  }

  // Referrals
  @Post('referrals')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(
    Role.MECHANIC,
    Role.DEALER,
    Role.FIELD_REP,
    Role.REGIONAL_ADMIN,
    Role.NATIONAL_ADMIN,
  )
  @ApiOperation({
    summary: 'Generate 128-bit secure referral token & QR URL for verified workshop',
  })
  async createReferral(
    @CurrentUser() actor: AuthenticatedActor,
    @Body() dto: CreateReferralDto,
  ) {
    return this.advocacyService.createReferral(actor, dto);
  }

  @Get('referrals')
  @UseGuards(AuthGuard)
  @ApiOperation({ summary: 'List scoped referrals' })
  async listReferrals(@CurrentUser() actor: AuthenticatedActor) {
    return this.advocacyService.listReferrals(actor);
  }

  @Get('referrals/:id')
  @UseGuards(AuthGuard)
  @ApiOperation({ summary: 'Get referral details' })
  async getReferral(
    @CurrentUser() actor: AuthenticatedActor,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.advocacyService.getReferralById(actor, id);
  }

  @Post('referrals/:id/cancel')
  @UseGuards(AuthGuard)
  @ApiOperation({ summary: 'Cancel an unused referral' })
  async cancelReferral(
    @CurrentUser() actor: AuthenticatedActor,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.advocacyService.cancelReferral(actor, id);
  }

  @Post('referrals/:id/replace-token')
  @UseGuards(AuthGuard)
  @ApiOperation({
    summary: 'Replace an unused lost referral token (invalidates old token)',
  })
  async replaceToken(
    @CurrentUser() actor: AuthenticatedActor,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.advocacyService.replaceReferralToken(actor, id);
  }

  // Fulfilment
  @Post('fulfilment-requests')
  @UseGuards(AuthGuard)
  @ApiOperation({ summary: 'Create dealer fulfilment request for referral' })
  async createFulfilment(
    @CurrentUser() actor: AuthenticatedActor,
    @Body() dto: CreateFulfilmentRequestDto,
  ) {
    return this.advocacyService.createFulfilmentRequest(actor, dto);
  }

  @Get('fulfilment-requests')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(Role.DEALER, Role.REGIONAL_ADMIN, Role.NATIONAL_ADMIN)
  @ApiOperation({ summary: 'List dealer fulfilment requests' })
  async listFulfilments(@CurrentUser() actor: AuthenticatedActor) {
    return this.advocacyService.listFulfilmentRequests(actor);
  }

  @Post('fulfilment-requests/:id/confirm')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(Role.DEALER, Role.REGIONAL_ADMIN, Role.NATIONAL_ADMIN)
  @ApiOperation({ summary: 'Confirm or decline availability on fulfilment request' })
  async confirmFulfilment(
    @CurrentUser() actor: AuthenticatedActor,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ConfirmFulfilmentDto,
  ) {
    return this.advocacyService.confirmFulfilmentRequest(actor, id, dto);
  }

  // Tyre Purchases & Verification
  @Post('tyre-purchases')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(
    Role.DEALER,
    Role.MECHANIC,
    Role.REGIONAL_ADMIN,
    Role.NATIONAL_ADMIN,
  )
  @ApiOperation({
    summary:
      'Submit synthetic tyre purchase evidence (referral or authorized stocking self-sale)',
  })
  async submitPurchase(
    @CurrentUser() actor: AuthenticatedActor,
    @Body() dto: SubmitTyrePurchaseDto,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    return this.advocacyService.submitPurchase(actor, dto, idempotencyKey);
  }

  @Get('tyre-purchases')
  @UseGuards(AuthGuard)
  @ApiOperation({ summary: 'List scoped tyre purchase submissions' })
  async listPurchases(@CurrentUser() actor: AuthenticatedActor) {
    return this.advocacyService.listPurchases(actor);
  }

  @Get('tyre-purchases/:id')
  @UseGuards(AuthGuard)
  @ApiOperation({ summary: 'Get tyre purchase details and risk flags' })
  async getPurchase(
    @CurrentUser() actor: AuthenticatedActor,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.advocacyService.getPurchaseById(actor, id);
  }

  @Post('tyre-purchases/:id/verify')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(Role.REGIONAL_ADMIN, Role.NATIONAL_ADMIN)
  @ApiOperation({
    summary: 'Independently verify tyre purchase and attribute advocacy units',
  })
  async verifyPurchase(
    @CurrentUser() actor: AuthenticatedActor,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PurchaseDecisionDto,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    return this.advocacyService.verifyPurchaseDecision(
      actor,
      id,
      'VERIFIED',
      dto,
      idempotencyKey,
    );
  }

  @Post('tyre-purchases/:id/request-correction')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(Role.REGIONAL_ADMIN, Role.NATIONAL_ADMIN)
  @ApiOperation({ summary: 'Request correction on tyre purchase evidence' })
  async requestCorrection(
    @CurrentUser() actor: AuthenticatedActor,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PurchaseDecisionDto,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    return this.advocacyService.verifyPurchaseDecision(
      actor,
      id,
      'CORRECTION_REQUIRED',
      dto,
      idempotencyKey,
    );
  }

  @Post('tyre-purchases/:id/reject')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(Role.REGIONAL_ADMIN, Role.NATIONAL_ADMIN)
  @ApiOperation({ summary: 'Reject tyre purchase submission' })
  async rejectPurchase(
    @CurrentUser() actor: AuthenticatedActor,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PurchaseDecisionDto,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    return this.advocacyService.verifyPurchaseDecision(
      actor,
      id,
      'REJECTED',
      dto,
      idempotencyKey,
    );
  }

  @Post('tyre-purchases/:id/reverse')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(Role.REGIONAL_ADMIN, Role.NATIONAL_ADMIN)
  @ApiOperation({
    summary: 'Reverse a verified tyre purchase with compensating advocacy event',
  })
  async reversePurchase(
    @CurrentUser() actor: AuthenticatedActor,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReversePurchaseDto,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    return this.advocacyService.reversePurchase(actor, id, dto, idempotencyKey);
  }

  // Advocacy Records & Metrics
  @Get('workshops/:id/advocacy')
  @UseGuards(AuthGuard)
  @ApiOperation({
    summary: 'Get separate workshop Advocacy Record (independent of Growth Record)',
  })
  async workshopAdvocacy(
    @CurrentUser() actor: AuthenticatedActor,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.advocacyService.getWorkshopAdvocacy(actor, id);
  }

  @Get('advocacy/overview')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(Role.REGIONAL_ADMIN, Role.NATIONAL_ADMIN)
  @ApiOperation({ summary: 'Get scoped operational advocacy metrics' })
  async overview(@CurrentUser() actor: AuthenticatedActor) {
    return this.advocacyService.getAdvocacyOverview(actor);
  }
}
