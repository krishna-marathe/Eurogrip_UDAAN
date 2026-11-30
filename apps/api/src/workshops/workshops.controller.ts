import {
  Body,
  Controller,
  Get,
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
import {
  CreateWorkshopDto,
  ListWorkshopsQueryDto,
  UpdateWorkshopDto,
  VerifyWorkshopDto,
} from './dto/workshop.dto';
import { WorkshopsService } from './workshops.service';

@ApiTags('workshops')
@Controller()
@UseGuards(AuthGuard, RolesGuard)
export class WorkshopsController {
  constructor(private readonly workshopsService: WorkshopsService) {}

  @Get('dealer-hubs')
  @ApiOperation({ summary: 'List dealer hubs within actor territory scope' })
  async listDealerHubs(@CurrentUser() actor: AuthenticatedActor) {
    return { data: await this.workshopsService.listDealerHubs(actor) };
  }

  @Post('workshops')
  @Roles(Role.DEALER, Role.FIELD_REP, Role.REGIONAL_ADMIN, Role.NATIONAL_ADMIN)
  @ApiOperation({ summary: 'Register a new stocking or non-stocking workshop' })
  async create(
    @CurrentUser() actor: AuthenticatedActor,
    @Body() dto: CreateWorkshopDto,
  ) {
    return this.workshopsService.createWorkshop(actor, dto);
  }

  @Get('workshops')
  @ApiOperation({
    summary: 'List workshops visible within the authenticated actor scope',
  })
  async list(
    @CurrentUser() actor: AuthenticatedActor,
    @Query() query: ListWorkshopsQueryDto,
  ) {
    return this.workshopsService.listWorkshops(actor, query);
  }

  @Get('workshops/:id')
  @ApiOperation({ summary: 'Get detailed workshop record within actor scope' })
  async getById(
    @CurrentUser() actor: AuthenticatedActor,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.workshopsService.getWorkshopById(actor, id);
  }

  @Patch('workshops/:id')
  @ApiOperation({ summary: 'Update editable workshop profile fields' })
  async update(
    @CurrentUser() actor: AuthenticatedActor,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateWorkshopDto,
  ) {
    return this.workshopsService.updateWorkshop(actor, id, dto);
  }

  @Post('workshops/:id/verify')
  @Roles(Role.DEALER, Role.FIELD_REP, Role.REGIONAL_ADMIN, Role.NATIONAL_ADMIN)
  @ApiOperation({
    summary:
      'Verify, reject, or request correction for a workshop (atomically issues Influence ID & Growth Passport on VERIFIED)',
  })
  async verify(
    @CurrentUser() actor: AuthenticatedActor,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: VerifyWorkshopDto,
  ) {
    return this.workshopsService.verifyWorkshop(actor, id, dto);
  }
}
