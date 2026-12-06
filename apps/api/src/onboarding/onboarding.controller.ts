import {
  Body,
  Controller,
  Get,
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
  CreateInvitationDto,
  ProvisionStaffRoleDto,
  ReviewOnboardingDto,
  SubmitDealerOnboardingDto,
  SubmitMechanicOnboardingDto,
} from './dto/onboarding.dto';
import { OnboardingService } from './onboarding.service';

@ApiTags('onboarding')
@Controller()
export class OnboardingController {
  constructor(private readonly onboardingService: OnboardingService) {}

  @Get('onboarding/regions')
  @ApiOperation({ summary: 'List regions and clusters for onboarding' })
  regions() {
    return this.onboardingService.listRegionsAndClusters();
  }

  @Get('onboarding/me')
  @UseGuards(AuthGuard)
  @ApiOperation({ summary: 'Get current user onboarding applications' })
  myApplications(@CurrentUser() user: AuthenticatedActor) {
    return this.onboardingService.getMyApplications(user.id);
  }

  @Post('onboarding/mechanic')
  @UseGuards(AuthGuard)
  @ApiOperation({ summary: 'Submit mechanic workshop onboarding application' })
  submitMechanic(
    @CurrentUser() user: AuthenticatedActor,
    @Body() dto: SubmitMechanicOnboardingDto,
  ) {
    return this.onboardingService.submitMechanicApplication(user, dto);
  }

  @Post('onboarding/dealer')
  @UseGuards(AuthGuard)
  @ApiOperation({ summary: 'Submit dealer partnership onboarding application' })
  submitDealer(
    @CurrentUser() user: AuthenticatedActor,
    @Body() dto: SubmitDealerOnboardingDto,
  ) {
    return this.onboardingService.submitDealerApplication(user, dto);
  }

  @Get('onboarding/applications')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(Role.REGIONAL_ADMIN, Role.NATIONAL_ADMIN, Role.FIELD_REP)
  @ApiOperation({ summary: 'List scoped onboarding applications for review' })
  listApplications(@CurrentUser() user: AuthenticatedActor) {
    return this.onboardingService.listApplications(user);
  }

  @Post('onboarding/applications/:id/review')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(Role.REGIONAL_ADMIN, Role.NATIONAL_ADMIN, Role.FIELD_REP)
  @ApiOperation({ summary: 'Approve, reject, or request corrections on an application' })
  reviewApplication(
    @CurrentUser() user: AuthenticatedActor,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReviewOnboardingDto,
  ) {
    return this.onboardingService.reviewApplication(user, id, dto);
  }

  @Post('admin/invitations/provision')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(Role.NATIONAL_ADMIN)
  @ApiOperation({ summary: 'Provision scoped Field Rep, Distributor, or Regional Admin role' })
  provisionStaff(
    @CurrentUser() user: AuthenticatedActor,
    @Body() dto: ProvisionStaffRoleDto,
  ) {
    return this.onboardingService.provisionStaffRole(user, dto);
  }

  @Post('admin/invitations')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(Role.NATIONAL_ADMIN, Role.REGIONAL_ADMIN)
  @ApiOperation({ summary: 'Invite a participant to activate an individual account' })
  createInvitation(
    @CurrentUser() user: AuthenticatedActor,
    @Body() dto: CreateInvitationDto,
  ) {
    return this.onboardingService.createInvitation(user, dto);
  }
}
